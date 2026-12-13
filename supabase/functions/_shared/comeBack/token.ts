// HMAC-SHA256 unsubscribe tokens. Web-standard globals only (Node + Deno).

const encoder = new TextEncoder()

async function hmac(profileId: string, secret: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(profileId))
  return new Uint8Array(sig)
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export async function signUnsubscribe(profileId: string, secret: string): Promise<string> {
  return toBase64Url(await hmac(profileId, secret))
}

export async function verifyUnsubscribe(
  profileId: string,
  token: string,
  secret: string,
): Promise<boolean> {
  const expected = encoder.encode(await signUnsubscribe(profileId, secret))
  const given = encoder.encode(token)
  if (expected.length !== given.length) return false
  let diff = 0
  for (let i = 0; i < expected.length; i++) diff |= expected[i] ^ given[i]
  return diff === 0
}
