import { TURNSTILE_SECRET_KEY } from 'astro:env/server'

// Cloudflare's test secret always passes, so `astro dev` works without the real keys (they only allow the live hostnames)
const DEV_SECRET = '1x0000000000000000000000000000000AA'

/** Checks a Turnstile token with Cloudflare. Tokens are single-use and expire after 5 minutes. */
export async function verifyTurnstile(token: string, ip?: string | null): Promise<boolean> {
  const secret = import.meta.env.DEV ? DEV_SECRET : TURNSTILE_SECRET_KEY
  if (!secret) throw new Error('TURNSTILE_SECRET_KEY is not set')

  const body = new URLSearchParams({ secret, response: token })
  if (ip) body.set('remoteip', ip)

  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body })
  if (!res.ok) return false
  const data = (await res.json()) as { success?: boolean }
  return data.success === true
}
