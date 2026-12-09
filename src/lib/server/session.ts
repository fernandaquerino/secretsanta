import 'server-only'
import { cache } from 'react'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { db } from '@/lib/supabase/admin'
import { hashToken, isWellFormedToken } from '@/lib/tokens'
import { pepper } from './keys'
import { toEvent, toParticipant } from './mappers'
import { AppError } from './errors'
import type { EventRecord, ParticipantRecord } from '@/lib/types'

/** Cookie httpOnly com o token do participante (o link vira sessão). */
export const PARTICIPANT_COOKIE = 'qn_p'
export const PARTICIPANT_COOKIE_MAX_AGE = 60 * 60 * 24 * 120 // 120 dias

export interface ParticipantSession {
  tokenId: string
  participant: ParticipantRecord
  event: EventRecord
}

/** Valida um token bruto e devolve a sessão (ou null). Não lança para token inválido. */
export async function resolveToken(token: string): Promise<ParticipantSession | null> {
  if (!isWellFormedToken(token)) return null
  const hash = hashToken(token, pepper())
  const { data, error } = await db()
    .from('participant_access_tokens')
    .select('id, revoked_at, last_used_at, participant:participants!inner(*, event:events!inner(*))')
    .eq('token_hash', hash)
    .is('revoked_at', null)
    .maybeSingle()
  if (error) {
    console.error('[querinoel] falha ao validar token', error.message)
    return null
  }
  if (!data) return null
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const p = (data as any).participant
  // atualiza last_used_at no máximo a cada 10 min
  const last = data.last_used_at ? new Date(data.last_used_at).getTime() : 0
  if (Date.now() - last > 10 * 60 * 1000) {
    void db().from('participant_access_tokens').update({ last_used_at: new Date().toISOString() }).eq('id', data.id).then()
  }
  return { tokenId: data.id, participant: toParticipant(p), event: toEvent(p.event) }
}

/** Sessão do participante na requisição atual (memoizada por request). */
export const getParticipantSession = cache(async (): Promise<ParticipantSession | null> => {
  const store = await cookies()
  const token = store.get(PARTICIPANT_COOKIE)?.value
  if (!token) return null
  return resolveToken(token)
})

/** Para páginas: redireciona para a home pública se não houver sessão válida. */
export async function requireParticipantPage(): Promise<ParticipantSession> {
  const s = await getParticipantSession()
  if (!s) redirect('/?link=invalido')
  return s
}

/** Para actions/rotas: lança 401 se não houver sessão válida. */
export async function requireParticipant(): Promise<ParticipantSession> {
  const s = await getParticipantSession()
  if (!s) throw new AppError('UNAUTHORIZED', 'Seu link expirou ou foi trocado. Peça um novo pra organização.', 401)
  return s
}
