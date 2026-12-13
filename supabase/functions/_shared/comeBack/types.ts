export type TemplateKind = 'sequence' | 'occasion'

export interface EmailTemplate {
  id: string
  campaign: string
  kind: TemplateKind
  sendAfterDays: number | null
  occasionMonth: number | null // 1-12
  occasionDay: number | null
  subject: string
  headline: string
  body: string
  buttonLabel: string
  enabled: boolean
}

export interface EndedBond {
  id: string
  lowerId: string | null // null = that account was deleted
  upperId: string | null
  startedAt: string // ISO timestamptz
  endedAt: string
}

export type LogStatus = 'sending' | 'sent' | 'failed' | 'skipped'

export interface LogEntry {
  recipientId: string
  bondId: string
  templateId: string
  occurrence: number // year for occasions, 0 for sequence
  status: LogStatus
  createdAt: string
}

export interface DueEmail {
  recipientId: string
  otherId: string
  bondId: string
  templateId: string
  occurrence: number
}
