import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import nodemailer from 'nodemailer'
import { isValidDate, localDate } from '../_shared/comeBack/dates.ts'
import { fillTemplate } from '../_shared/comeBack/fillTemplate.ts'
import { selectDue } from '../_shared/comeBack/selectDue.ts'
import { signUnsubscribe } from '../_shared/comeBack/token.ts'
import type {
  DueEmail,
  EmailTemplate,
  EndedBond,
  LogEntry,
  LogStatus,
} from '../_shared/comeBack/types.ts'
import {
  buildValues,
  type ChapterLetter,
  type TemplateValues,
} from '../_shared/comeBack/values.ts'
import { renderComeBackEmail } from './email.tsx'

const REQUIRED_ENV = [
  'SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
  'GMAIL_USER',
  'GMAIL_APP_PASSWORD',
  'APP_URL',
  'UNSUBSCRIBE_SECRET',
  'CRON_SECRET',
  'EMAIL_TIMEZONE',
  'COME_BACK_LAUNCH_DATE',
] as const

const PREVIEW_VALUES: TemplateValues = {
  recipient_name: 'Aanya',
  their_name: 'Ishan',
  letter_count: '42',
  first_letter_date: '14 March',
  chapter_length: '9 months',
  first_line: "I'm writing this from the train, and the window keeps fogging up…",
}

const PAGE = 1000
const TIME_BUDGET_MS = 90_000 // pg_net's timeout (email-cron.sql) is 150 s, comfortably above this

type Row = Record<string, unknown>
type Env = Record<(typeof REQUIRED_ENV)[number], string>

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function errMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

/** For email_log.error: no addresses, bounded length. */
function safeError(msg: string): string {
  return msg.replace(/[^\s<>"',;:()]+@[^\s<>"',;:()]+/g, '[redacted]').slice(0, 500)
}

/** Constant-time string compare; hashes first so lengths do not leak. */
async function safeEqual(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder()
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ])
  const x = new Uint8Array(ha)
  const y = new Uint8Array(hb)
  let diff = 0
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i]
  return diff === 0
}

/** Reads every row, paging past PostgREST's default row cap. */
async function selectAll(
  build: (from: number, to: number) => PromiseLike<{ data: Row[] | null; error: { message: string } | null }>,
): Promise<Row[]> {
  const out: Row[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build(from, from + PAGE - 1)
    if (error !== null) throw new Error(error.message)
    const rows = data ?? []
    out.push(...rows)
    if (rows.length < PAGE) return out
  }
}

const str = (v: unknown): string => String(v)
const strOrNull = (v: unknown): string | null => (v === null || v === undefined ? null : String(v))
const numOrNull = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v))

function toBond(r: Row): EndedBond {
  return {
    id: str(r.id),
    lowerId: strOrNull(r.lower_id),
    upperId: strOrNull(r.upper_id),
    startedAt: str(r.started_at),
    endedAt: str(r.ended_at),
  }
}

function toTemplate(r: Row): EmailTemplate {
  return {
    id: str(r.id),
    campaign: str(r.campaign),
    kind: r.kind === 'occasion' ? 'occasion' : 'sequence',
    sendAfterDays: numOrNull(r.send_after_days),
    occasionMonth: numOrNull(r.occasion_month),
    occasionDay: numOrNull(r.occasion_day),
    subject: str(r.subject),
    headline: str(r.headline),
    body: str(r.body),
    buttonLabel: str(r.button_label),
    enabled: r.enabled === true,
  }
}

function toLog(r: Row): LogEntry {
  return {
    recipientId: str(r.recipient_id),
    bondId: str(r.bond_id),
    templateId: str(r.template_id),
    occurrence: Number(r.occurrence),
    status: str(r.status) as LogStatus,
    createdAt: str(r.created_at),
  }
}

function toLetter(r: Row): ChapterLetter {
  return {
    senderId: strOrNull(r.sender_id),
    receiverId: strOrNull(r.receiver_id),
    message: str(r.message),
    createdAt: str(r.created_at),
    scheduledFor: strOrNull(r.scheduled_for),
    senderDeletedAt: strOrNull(r.sender_deleted_at),
    receiverDeletedAt: strOrNull(r.receiver_deleted_at),
  }
}

function logRow(e: DueEmail, status: LogStatus, error?: string): Row {
  return {
    recipient_id: e.recipientId,
    bond_id: e.bondId,
    template_id: e.templateId,
    occurrence: e.occurrence,
    status,
    error: error ?? null,
  }
}

async function setStatus(
  db: SupabaseClient,
  e: DueEmail,
  status: LogStatus,
  error: string | null,
  sentAt: string | null = null,
): Promise<void> {
  const { error: err } = await db
    .from('email_log')
    .update({ status, error: error === null ? null : safeError(error), sent_at: sentAt })
    .eq('recipient_id', e.recipientId)
    .eq('bond_id', e.bondId)
    .eq('template_id', e.templateId)
    .eq('occurrence', e.occurrence)
  if (err) {
    console.error('log update failed', e.recipientId, e.templateId, safeError(err.message))
    if (status === 'sent') {
      console.error(
        'SENT BUT NOT RECORDED',
        `recipient=${e.recipientId} bond=${e.bondId} template=${e.templateId} occurrence=${e.occurrence}`,
      )
    }
  }
}

type Filled = Extract<ReturnType<typeof fillTemplate>, { ok: true }>

interface Links {
  appUrl: string
  joinUrl: string
  unsubscribeUrl: string
  oneClickUrl: string
}

async function deliver(
  transport: nodemailer.Transporter,
  from: string,
  to: string,
  filled: Filled,
  links: Links,
): Promise<void> {
  const { html, text } = await renderComeBackEmail({
    subject: filled.subject,
    headline: filled.headline,
    paragraphs: filled.paragraphs,
    buttonLabel: filled.buttonLabel,
    joinUrl: links.joinUrl,
    unsubscribeUrl: links.unsubscribeUrl,
    appUrl: links.appUrl,
  })
  await transport.sendMail({
    from,
    to,
    subject: filled.subject,
    html,
    text,
    headers: {
      // RFC 8058: exactly one URI, the one-click POST target.
      'List-Unsubscribe': `<${links.oneClickUrl}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  })
}

async function preview(
  db: SupabaseClient,
  transport: nodemailer.Transporter,
  from: string,
  appUrl: string,
  to: string,
  templateId: string | null,
): Promise<Response> {
  if (templateId === null || templateId === '') return json({ error: 'template is required' }, 400)
  const { data, error } = await db.from('email_templates').select('*').eq('id', templateId).maybeSingle()
  if (error) return json({ error: error.message }, 500)
  if (data === null) return json({ error: 'template not found' }, 404)
  const filled = fillTemplate(toTemplate(data as Row), PREVIEW_VALUES)
  if (!filled.ok) return json(filled)
  try {
    await deliver(transport, from, to, filled, {
      appUrl,
      joinUrl: `${appUrl}/join/PREVIEW`,
      unsubscribeUrl: `${appUrl}/unsubscribe`,
      oneClickUrl: `${appUrl}/unsubscribe`,
    })
  } catch (e) {
    return json({ error: errMessage(e) }, 502)
  }
  return json(filled)
}

Deno.serve(async (req: Request): Promise<Response> => {
  const startedAt = Date.now()
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405)
  // 1. Auth, then configuration. Nothing falls back to a default.
  const given = req.headers.get('x-cron-secret') ?? ''
  const expectedSecret = Deno.env.get('CRON_SECRET') ?? ''
  if (expectedSecret === '' || !(await safeEqual(given, expectedSecret))) {
    return json({ error: 'unauthorized' }, 401)
  }
  const env = {} as Env
  for (const name of REQUIRED_ENV) {
    const v = Deno.env.get(name)
    if (v === undefined || v.trim() === '') return json({ error: `${name} is not set` }, 500)
    env[name] = v
  }
  if (!isValidDate(env.COME_BACK_LAUNCH_DATE)) {
    return json({ error: 'COME_BACK_LAUNCH_DATE must be a real YYYY-MM-DD date' }, 500)
  }

  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: env.EMAIL_TIMEZONE })
  } catch {
    return json({ error: 'EMAIL_TIMEZONE is not a valid time zone' }, 500)
  }

  let transport: nodemailer.Transporter | null = null
  try {
    const url = new URL(req.url)
    // 2. Service-role client.
    const db = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    transport = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      pool: true,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 10000,
      auth: { user: env.GMAIL_USER, pass: env.GMAIL_APP_PASSWORD },
    })
    const from = `"Dear Jee" <${env.GMAIL_USER}>`
    const appUrl = env.APP_URL.replace(/\/+$/, '')

    const previewTo = url.searchParams.get('preview_to')
    const dryRun = url.searchParams.get('dry_run') === '1'
    if (previewTo !== null && (dryRun || previewTo.trim() === '')) {
      return json({ error: 'preview_to cannot be empty or combined with dry_run' }, 400)
    }
    if (previewTo !== null) {
      return await preview(db, transport, from, appUrl, previewTo, url.searchParams.get('template'))
    }

    // 3. Load.
    const bondRows = await selectAll((a, b) =>
      db.from('bonds').select('*').not('ended_at', 'is', null).order('id').range(a, b),
    )
    const endedBonds = bondRows.map(toBond)
    const currentlyBonded = new Set(
      (
        await selectAll((a, b) => db.from('profiles').select('id').not('partner_id', 'is', null).order('id').range(a, b))
      ).map((r) => str(r.id)),
    )
    const optedOut = new Set(
      (await selectAll((a, b) => db.from('email_opt_outs').select('profile_id').order('profile_id').range(a, b))).map((r) =>
        str(r.profile_id),
      ),
    )
    const templates = (
      await selectAll((a, b) => db.from('email_templates').select('*').eq('campaign', 'bond_ended').order('id').range(a, b))
    ).map(toTemplate)
    const templateIds = templates.map((t) => t.id)
    const log =
      templateIds.length === 0
        ? []
        : (
            await selectAll((a, b) =>
              db.from('email_log').select('*').in('template_id', templateIds).order('id').range(a, b),
            )
          ).map(toLog)

    // 4. Decide.
    const now = new Date().toISOString()
    const today = localDate(now, env.EMAIL_TIMEZONE)
    const plan = selectDue({
      endedBonds,
      currentlyBonded,
      optedOut,
      templates,
      log,
      launchDate: env.COME_BACK_LAUNCH_DATE,
      timeZone: env.EMAIL_TIMEZONE,
      today,
      now,
    })

    if (dryRun) {
      return json({ today, send: plan.send, skip: plan.skip })
    }

    // 5. Record the skipped steps. Existing rows are left alone.
    let skipped = 0
    let sent = 0
    let failed = 0
    let deferred = 0
    if (plan.skip.length > 0) {
      const { error } = await db
        .from('email_log')
        .upsert(
          plan.skip.map((e) => logRow(e, 'skipped')),
          { onConflict: 'recipient_id,bond_id,template_id,occurrence', ignoreDuplicates: true },
        )
      if (error) console.error('skip log failed', safeError(error.message))
      else skipped += plan.skip.length
      // A leftover 'failed' row, or a stale 'sending' one (a crashed run, over an
      // hour old), would be retried after the later step; supersede both.
      const staleBefore = new Date(Date.now() - 60 * 60 * 1000).toISOString()
      for (const e of plan.skip) {
        const { error: supErr } = await db
          .from('email_log')
          .update({ status: 'skipped', error: 'superseded by a later step' })
          .eq('recipient_id', e.recipientId)
          .eq('bond_id', e.bondId)
          .eq('template_id', e.templateId)
          .eq('occurrence', e.occurrence)
          .or(`status.eq.failed,and(status.eq.sending,created_at.lt.${staleBefore})`)
        if (supErr) console.error('supersede failed', e.recipientId, e.templateId, safeError(supErr.message))
      }
    }

    // 6. Send, one at a time.
    const bondById = new Map(endedBonds.map((b) => [b.id, b]))
    const frozenNames = new Map(
      bondRows.map((r) => [str(r.id), { lower: strOrNull(r.lower_name), upper: strOrNull(r.upper_name) }]),
    )
    const templateById = new Map(templates.map((t) => [t.id, t]))
    for (const e of plan.send) {
      if (Date.now() - startedAt > TIME_BUDGET_MS) {
        deferred++
        continue
      }
      try {
        const { data: claimed, error: claimErr } = await db.rpc('claim_email', {
          p_recipient: e.recipientId,
          p_bond: e.bondId,
          p_template: e.templateId,
          p_occurrence: e.occurrence,
        })
        if (claimErr) throw new Error(`claim_email: ${claimErr.message}`)
        if (claimed !== true) continue
      } catch (claimFailure) {
        failed++
        console.error('claim failed', e.recipientId, e.templateId, errMessage(claimFailure))
        continue
      }

      try {
        const bond = bondById.get(e.bondId)
        const template = templateById.get(e.templateId)
        const names = frozenNames.get(e.bondId)
        if (bond === undefined || template === undefined || names === undefined) {
          throw new Error('bond or template vanished')
        }

        const { data: me, error: meErr } = await db
          .from('profiles')
          .select('full_name, partner_id')
          .eq('id', e.recipientId)
          .maybeSingle()
        if (meErr) throw new Error(`recipient profile: ${meErr.message}`)
        if (me === null) throw new Error('recipient profile not found')

        const { data: other, error: otherErr } = await db
          .from('profiles')
          .select('invite_code, partner_id')
          .eq('id', e.otherId)
          .maybeSingle()
        if (otherErr) throw new Error(`other profile: ${otherErr.message}`)
        if (other === null) throw new Error('other profile not found')
        const inviteCode = strOrNull(other.invite_code)
        if (inviteCode === null || inviteCode === '') throw new Error('other profile has no invite code')

        const { data: optOut, error: optErr } = await db
          .from('email_opt_outs')
          .select('profile_id')
          .eq('profile_id', e.recipientId)
          .maybeSingle()
        if (optErr) throw new Error(`opt-out check: ${optErr.message}`)
        const stale =
          optOut !== null
            ? 'recipient opted out'
            : me.partner_id !== null || other.partner_id !== null
              ? 'bonded again'
              : null
        if (stale !== null) {
          skipped++
          await setStatus(db, e, 'skipped', stale)
          continue
        }

        const letters = (
          await selectAll((a, b) =>
            db
              .from('letters')
              .select(
                'sender_id, receiver_id, message, created_at, scheduled_for, sender_deleted_at, receiver_deleted_at',
              )
              .eq('bond_id', e.bondId)
              .order('id')
              .range(a, b),
          )
        ).map(toLetter)

        const { data: userData, error: userErr } = await db.auth.admin.getUserById(e.recipientId)
        if (userErr) throw new Error(`getUserById: ${userErr.message}`)
        const to = userData.user?.email
        if (to === undefined || to === '') throw new Error('recipient has no email')

        const values = buildValues({
          recipientId: e.recipientId,
          recipientName: strOrNull(me.full_name) ?? '',
          theirName: bond.lowerId === e.otherId ? names.lower : names.upper,
          bond,
          letters,
          timeZone: env.EMAIL_TIMEZONE,
        })
        const filled = fillTemplate(template, values)
        if (!filled.ok) {
          if (filled.reason === 'missing_value') {
            skipped++
            await setStatus(db, e, 'skipped', filled.detail)
          } else {
            failed++
            await setStatus(db, e, 'failed', filled.detail)
          }
          continue
        }

        const token = await signUnsubscribe(e.recipientId, env.UNSUBSCRIBE_SECRET)
        await deliver(transport, from, to, filled, {
          appUrl,
          joinUrl: `${appUrl}/join/${inviteCode}`,
          unsubscribeUrl: `${appUrl}/unsubscribe?u=${e.recipientId}&t=${token}`,
          oneClickUrl: `${env.SUPABASE_URL}/functions/v1/email-unsubscribe?u=${e.recipientId}&t=${token}`,
        })
        sent++
        await setStatus(db, e, 'sent', null, new Date().toISOString())
      } catch (sendFailure) {
        failed++
        await setStatus(db, e, 'failed', errMessage(sendFailure))
      }
    }

    return json({ today, sent, skipped, failed, deferred })
  } catch (err) {
    console.error('run failed', errMessage(err))
    return json({ error: errMessage(err) }, 500)
  } finally {
    // pool: true keeps sockets open; close on every path.
    transport?.close()
  }
})
