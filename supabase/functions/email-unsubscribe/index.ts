import { createClient } from '@supabase/supabase-js'
import { verifyUnsubscribe } from '../_shared/comeBack/token.ts'

// Deployed with --no-verify-jwt: the HMAC token is the authorization.
// POST only. A GET must never unsubscribe (mail scanners prefetch links).

const FK_VIOLATION = '23503'

function corsHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    Vary: 'Origin',
  }
  const appUrl = (Deno.env.get('APP_URL') ?? '').replace(/\/+$/, '')
  if (appUrl !== '') headers['Access-Control-Allow-Origin'] = appUrl
  return headers
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(), 'Content-Type': 'application/json' },
  })
}

type Fields = { profileId: string; token: string } | null

/** Query string (RFC 8058 one-click) wins; otherwise the JSON body from the app. */
async function readFields(req: Request): Promise<Fields> {
  const q = new URL(req.url).searchParams
  const qu = q.get('u')
  const qt = q.get('t')
  if (qu !== null && qt !== null && qu !== '' && qt !== '') {
    return { profileId: qu, token: qt }
  }
  const type = req.headers.get('content-type') ?? ''
  if (type.includes('application/json')) {
    let body: unknown
    try {
      body = await req.json()
    } catch {
      return null
    }
    if (typeof body !== 'object' || body === null) return null
    const { profileId, token } = body as Record<string, unknown>
    if (typeof profileId !== 'string' || typeof token !== 'string') return null
    if (profileId === '' || token === '') return null
    return { profileId, token }
  }
  return null
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders() })
  }
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405)

  const secret = Deno.env.get('UNSUBSCRIBE_SECRET') ?? ''
  const url = Deno.env.get('SUPABASE_URL') ?? ''
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  if (secret === '' || url === '' || serviceKey === '') {
    console.error('email-unsubscribe: missing configuration')
    return json({ error: 'server not configured' }, 500)
  }

  const fields = await readFields(req)
  if (fields === null) return json({ error: 'missing profileId or token' }, 400)

  let valid: boolean
  try {
    valid = await verifyUnsubscribe(fields.profileId, fields.token, secret)
  } catch {
    console.error('email-unsubscribe: token verification failed')
    return json({ error: 'server error' }, 500)
  }
  if (!valid) return json({ error: 'invalid token' }, 403)

  const db = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  // ignoreDuplicates keeps the original opted_out_at on a repeat unsubscribe.
  const { error } = await db
    .from('email_opt_outs')
    .upsert({ profile_id: fields.profileId }, { onConflict: 'profile_id', ignoreDuplicates: true })

  // A deleted profile violates the FK. Still 200: never reveal which ids exist.
  if (error && error.code !== FK_VIOLATION) {
    console.error(`email-unsubscribe: upsert failed for ${fields.profileId}: ${error.code ?? ''}`)
    return json({ error: 'server error' }, 500)
  }
  return json({ ok: true })
})
