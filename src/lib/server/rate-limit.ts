import 'server-only'
import { db } from '@/lib/supabase/admin'
import { AppError } from './errors'
import { clientIp } from './request'

export const LIMITS = {
  session: { limit: 20, window: 60 },
  reveal: { limit: 30, window: 60 },
  participantWrite: { limit: 60, window: 60 },
  upload: { limit: 30, window: 300 },
  adminLogin: { limit: 8, window: 300 },
  adminDraw: { limit: 20, window: 60 },
} as const

export type LimitName = keyof typeof LIMITS

/** Lança AppError 429 se o limite estourou. Chave = nome + IP (+ sufixo opcional). */
export async function rateLimit(name: LimitName, suffix = ''): Promise<void> {
  const { limit, window } = LIMITS[name]
  const ip = await clientIp()
  const { data, error } = await db().rpc('rate_limit_hit', {
    p_key: `${name}:${ip}${suffix ? `:${suffix}` : ''}`,
    p_limit: limit,
    p_window_seconds: window,
  })
  if (error) {
    console.error('[querinoel] rate limit indisponível', error.message)
    throw new AppError('RATE_LIMIT_UNAVAILABLE', 'Serviço temporariamente indisponível. Tenta de novo já já.', 503)
  }
  if (data !== true) {
    throw new AppError('RATE_LIMITED', 'Calma, apressadinho! Espera um minutinho e tenta de novo.', 429)
  }
}
