import { describe, expect, it } from 'vitest'
import { fillTemplate } from './fillTemplate.ts'
import type { TemplateValues } from './values.ts'
import type { EmailTemplate } from './types.ts'

const values: TemplateValues = {
  recipient_name: 'Ishan',
  their_name: 'Jee',
  letter_count: '12',
  first_letter_date: '14 March',
  chapter_length: '3 months',
  first_line: 'Hello there',
}

function tpl(over: Partial<EmailTemplate> = {}): EmailTemplate {
  return {
    id: 't1',
    campaign: 'c',
    kind: 'sequence',
    sendAfterDays: 1,
    occasionMonth: null,
    occasionDay: null,
    subject: 'Subject',
    headline: 'Headline',
    body: 'Body',
    buttonLabel: 'Button',
    enabled: true,
    ...over,
  }
}

describe('fillTemplate', () => {
  it('fills every placeholder in subject, headline, body and button', () => {
    const r = fillTemplate(
      tpl({
        subject: '{{recipient_name}}, {{their_name}}',
        headline: '{{letter_count}} letters',
        body: 'Since {{first_letter_date}} for {{chapter_length}}.\nSame para.\n\n\n{{first_line}}\n\nBye {{their_name}}',
        buttonLabel: 'Write to {{their_name}}',
      }),
      values,
    )
    expect(r).toEqual({
      ok: true,
      subject: 'Ishan, Jee',
      headline: '12 letters',
      paragraphs: [
        { kind: 'text', text: 'Since 14 March for 3 months. Same para.' },
        { kind: 'quote', text: 'Hello there' },
        { kind: 'text', text: 'Bye Jee' },
      ],
      buttonLabel: 'Write to Jee',
    })
  })

  it('unknown placeholder fails with unknown_placeholder naming it', () => {
    const a = fillTemplate(tpl({ body: 'Hi {{nickname}}' }), values)
    expect(a).toEqual({ ok: false, reason: 'unknown_placeholder', detail: 'nickname' })
    const b = fillTemplate(tpl({ subject: 'Hi {{their name}}' }), values)
    expect(b).toEqual({ ok: false, reason: 'unknown_placeholder', detail: 'their name' })
  })

  it('null value fails with missing_value naming it', () => {
    const r = fillTemplate(tpl({ body: 'Hi {{their_name}}' }), { ...values, their_name: null })
    expect(r).toEqual({ ok: false, reason: 'missing_value', detail: 'their_name' })
  })

  it('a paragraph that is exactly {{first_line}} becomes a quote', () => {
    const r = fillTemplate(tpl({ body: 'Before\n\n{{first_line}}\n\nAfter {{first_line}}' }), values)
    expect(r.ok && r.paragraphs.map((p) => p.kind)).toEqual(['text', 'quote', 'text'])
  })

  it('a value containing <b> and {{x}} is inserted literally and not re-expanded', () => {
    const r = fillTemplate(tpl({ body: 'Said: {{first_line}}' }), { ...values, first_line: '<b>hi</b> {{x}}' })
    expect(r.ok && r.paragraphs).toEqual([{ kind: 'text', text: 'Said: <b>hi</b> {{x}}' }])
  })

  it('an unclosed {{name or a stray }} in the template fails naming the field', () => {
    const a = fillTemplate(tpl({ body: 'Hi {{recipient_name,' }), values)
    expect(a).toEqual({ ok: false, reason: 'unknown_placeholder', detail: 'unclosed or stray braces in body' })
    const b = fillTemplate(tpl({ subject: 'oops }}' }), values)
    expect(b).toEqual({ ok: false, reason: 'unknown_placeholder', detail: 'unclosed or stray braces in subject' })
  })
})
