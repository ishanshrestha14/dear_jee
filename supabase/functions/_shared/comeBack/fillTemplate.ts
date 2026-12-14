import type { EmailTemplate } from './types.ts'
import type { TemplateValues } from './values.ts'

export type Paragraph = { kind: 'text'; text: string } | { kind: 'quote'; text: string }
export type Filled =
  | { ok: true; subject: string; headline: string; paragraphs: Paragraph[]; buttonLabel: string }
  | { ok: false; reason: 'unknown_placeholder' | 'missing_value'; detail: string }

export const PLACEHOLDERS: ReadonlyArray<keyof TemplateValues> = [
  'recipient_name',
  'their_name',
  'letter_count',
  'first_letter_date',
  'chapter_length',
  'first_line',
]

const TOKEN = /\{\{([^{}]*)\}\}/g

function isKnown(name: string): name is keyof TemplateValues {
  return (PLACEHOLDERS as ReadonlyArray<string>).includes(name)
}

type Fail = Extract<Filled, { ok: false }>

/** Fill one string; the template text is scanned, never the inserted values. */
function fill(text: string, v: TemplateValues): { text: string } | Fail {
  let failure: Fail | null = null
  const out = text.replace(TOKEN, (_m, name: string) => {
    if (failure !== null) return ''
    if (!isKnown(name)) {
      failure = { ok: false, reason: 'unknown_placeholder', detail: name }
      return ''
    }
    const value = v[name]
    if (value === null) {
      failure = { ok: false, reason: 'missing_value', detail: name }
      return ''
    }
    return value
  })
  return failure !== null ? failure : { text: out }
}

function firstUnknown(texts: string[]): Fail | null {
  for (const t of texts) {
    for (const m of t.matchAll(TOKEN)) {
      if (!isKnown(m[1])) return { ok: false, reason: 'unknown_placeholder', detail: m[1] }
    }
  }
  return null
}

/** Template text with every well-formed token removed must hold no brace pair. */
function firstStray(fields: Array<[string, string]>): Fail | null {
  for (const [field, text] of fields) {
    if (/\{\{|\}\}/.test(text.replace(TOKEN, ''))) {
      return { ok: false, reason: 'unknown_placeholder', detail: `unclosed or stray braces in ${field}` }
    }
  }
  return null
}

export function fillTemplate(t: EmailTemplate, v: TemplateValues): Filled {
  const rawParagraphs = t.body
    .split(/\n\s*\n/)
    .map((p) => p.trim().replace(/\s*\n\s*/g, ' '))
    .filter((p) => p !== '')

  // A typo anywhere is the owner's to fix; report it before any missing value.
  const unknown = firstUnknown([t.subject, t.headline, t.buttonLabel, ...rawParagraphs])
  if (unknown !== null) return unknown
  // An unclosed `{{name` or a stray `}}` would otherwise reach the email literally.
  const stray = firstStray([
    ['subject', t.subject],
    ['headline', t.headline],
    ['button label', t.buttonLabel],
    ...rawParagraphs.map((p): [string, string] => ['body', p]),
  ])
  if (stray !== null) return stray

  const subject = fill(t.subject, v)
  if ('ok' in subject) return subject
  const headline = fill(t.headline, v)
  if ('ok' in headline) return headline
  const buttonLabel = fill(t.buttonLabel, v)
  if ('ok' in buttonLabel) return buttonLabel

  const paragraphs: Paragraph[] = []
  for (const raw of rawParagraphs) {
    const filled = fill(raw, v)
    if ('ok' in filled) return filled
    paragraphs.push({ kind: raw === '{{first_line}}' ? 'quote' : 'text', text: filled.text })
  }

  return { ok: true, subject: subject.text, headline: headline.text, paragraphs, buttonLabel: buttonLabel.text }
}
