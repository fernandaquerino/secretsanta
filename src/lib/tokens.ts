/**
 * Tokens individuais dos participantes.
 *
 *   token       32 bytes aleatórios (base64url, 43 chars) — vai no link do WhatsApp
 *   hash        HMAC-SHA256(pepper, token) — único dado usado para validar
 *   ciphertext  AES-256-GCM(token) — permite ao admin copiar o link de novo
 *               sem guardar o token em texto puro. Autenticado: adulteração
 *               no banco é detectada na decifragem.
 *
 * Funções puras (recebem as chaves) para facilitar testes.
 */
import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

export const TOKEN_BYTES = 32
const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/

export function generateToken(): string {
  return randomBytes(TOKEN_BYTES).toString('base64url')
}

export function isWellFormedToken(token: unknown): token is string {
  return typeof token === 'string' && TOKEN_RE.test(token)
}

export function hashToken(token: string, pepper: Buffer): string {
  return createHmac('sha256', pepper).update(token, 'utf8').digest('hex')
}

export function hashesEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a, 'hex')
  const bb = Buffer.from(b, 'hex')
  return ba.length === bb.length && timingSafeEqual(ba, bb)
}

/** Formato: v1.<iv>.<tag>.<ciphertext> (base64url). AAD amarra o token ao participante. */
export function encryptToken(token: string, key: Buffer, participantId: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  cipher.setAAD(Buffer.from(`querinoel:${participantId}`, 'utf8'))
  const ct = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return ['v1', iv.toString('base64url'), tag.toString('base64url'), ct.toString('base64url')].join('.')
}

export function decryptToken(payload: string, key: Buffer, participantId: string): string {
  const [version, ivB64, tagB64, ctB64] = payload.split('.')
  if (version !== 'v1' || !ivB64 || !tagB64 || !ctB64) throw new Error('TOKEN_CIPHERTEXT_INVALID')
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(ivB64, 'base64url'))
  decipher.setAAD(Buffer.from(`querinoel:${participantId}`, 'utf8'))
  decipher.setAuthTag(Buffer.from(tagB64, 'base64url'))
  const pt = Buffer.concat([decipher.update(Buffer.from(ctB64, 'base64url')), decipher.final()])
  return pt.toString('utf8')
}

export function participantLink(appUrl: string, token: string): string {
  return `${appUrl.replace(/\/+$/, '')}/p/${token}`
}
