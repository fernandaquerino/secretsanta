import 'server-only'
import { headers } from 'next/headers'

/** IP do cliente (Vercel define x-forwarded-for / x-real-ip). */
export async function clientIp(): Promise<string> {
  const h = await headers()
  const fwd = h.get('x-forwarded-for')
  if (fwd) return fwd.split(',')[0]!.trim()
  return h.get('x-real-ip') ?? 'unknown'
}
