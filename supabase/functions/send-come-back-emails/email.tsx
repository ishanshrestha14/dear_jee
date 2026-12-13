import {
  Body,
  Button,
  Container,
  Font,
  Head,
  Html,
  Img,
  Link,
  Preview,
  Section,
  Text,
} from '@react-email/components'
import { render } from '@react-email/render'
import type { Paragraph } from '../_shared/comeBack/fillTemplate.ts'

export type ComeBackEmailProps = {
  subject: string
  headline: string
  paragraphs: Paragraph[]
  buttonLabel: string
  joinUrl: string
  unsubscribeUrl: string
  appUrl: string
}

const INK = '#2C2825'
const PAPER = '#FDFBF7'
const LINEN = '#F4EFE6'
const ACCENT = '#C87963'
const EDGE = '#e8e0d2'
const MUTED = '#8a8078'

const hand = 'Caveat, Georgia, serif'
const serif = 'Georgia, serif'
const sans = 'Helvetica, Arial, sans-serif'

function ComeBackEmail(p: ComeBackEmailProps) {
  const firstText = p.paragraphs.find((x) => x.kind === 'text')
  const preview = (firstText?.text ?? '').slice(0, 90)

  return (
    <Html lang="en">
      <Head>
        <meta name="color-scheme" content="light only" />
        <Font
          fontFamily="Caveat"
          fallbackFontFamily="Georgia"
          webFont={{
            url: 'https://fonts.gstatic.com/s/caveat/v23/WnznHAc5bAfYB2QRah7pcpNvOx-pjfJ9eIWpYT5KmgqHsA.woff2',
            format: 'woff2',
          }}
          fontWeight={400}
          fontStyle="normal"
        />
      </Head>
      <Preview>{preview}</Preview>
      <Body style={{ backgroundColor: LINEN, margin: 0, padding: '14px' }}>
        <Container style={{ maxWidth: '520px', margin: '0 auto' }}>
          <Section
            style={{
              backgroundColor: PAPER,
              borderRadius: '8px',
              padding: '26px 22px',
              textAlign: 'center',
            }}
          >
            <Img
              src={`${p.appUrl}/email/seal.png`}
              width={54}
              height={54}
              alt="Dear Jee"
              style={{ margin: '0 auto' }}
            />
            <Text
              style={{
                fontFamily: hand,
                fontStyle: 'italic',
                fontSize: '34px',
                lineHeight: '1.1',
                color: INK,
                margin: '12px 0 2px',
              }}
            >
              {p.headline}
            </Text>
            {p.paragraphs.map((para, i) =>
              para.kind === 'quote' ? (
                <Text
                  key={i}
                  style={{
                    fontFamily: serif,
                    fontStyle: 'italic',
                    fontSize: '14px',
                    lineHeight: '1.7',
                    color: INK,
                    textAlign: 'left',
                    borderTop: `1px dashed ${EDGE}`,
                    borderBottom: `1px dashed ${EDGE}`,
                    padding: '12px 0',
                    margin: '0 0 20px',
                  }}
                >
                  {para.text}
                </Text>
              ) : (
                <Text
                  key={i}
                  style={{
                    fontFamily: serif,
                    fontSize: '15px',
                    lineHeight: '1.7',
                    color: INK,
                    textAlign: 'left',
                    margin: i === 0 ? '14px 0 18px' : '0 0 18px',
                  }}
                >
                  {para.text}
                </Text>
              ),
            )}
            <Button
              href={p.joinUrl}
              style={{
                backgroundColor: ACCENT,
                color: PAPER,
                fontFamily: sans,
                fontSize: '14px',
                borderRadius: '999px',
                padding: '13px 26px',
                textDecoration: 'none',
                display: 'inline-block',
              }}
            >
              {p.buttonLabel}
            </Button>
            <Text
              style={{
                fontFamily: hand,
                fontStyle: 'italic',
                fontSize: '26px',
                color: INK,
                margin: '22px 0 0',
              }}
            >
              — Dear Jee
            </Text>
          </Section>
          <Text
            style={{
              fontFamily: sans,
              fontSize: '11px',
              lineHeight: '1.6',
              color: MUTED,
              textAlign: 'center',
              margin: '14px 0 8px',
            }}
          >
            You're getting this because a chapter of yours on Dear Jee ended.
            <br />
            <Link href={p.unsubscribeUrl} style={{ color: MUTED, textDecoration: 'underline' }}>
              Stop these emails
            </Link>
          </Text>
        </Container>
      </Body>
    </Html>
  )
}

export async function renderComeBackEmail(
  p: ComeBackEmailProps,
): Promise<{ html: string; text: string }> {
  const html = await render(<ComeBackEmail {...p} />)
  const text = await render(<ComeBackEmail {...p} />, { plainText: true })
  return { html, text }
}
