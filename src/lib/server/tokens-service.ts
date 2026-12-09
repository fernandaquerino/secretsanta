import 'server-only'
import { db } from '@/lib/supabase/admin'
import { env } from '@/lib/env'
import { decryptToken, encryptToken, generateToken, hashToken, participantLink } from '@/lib/tokens'
import { encryptionKey, pepper } from './keys'
import { fromDbError, must } from './errors'

/** Cria (ou regenera) o link do participante. O link antigo para de funcionar na hora. */
export async function issueToken(participantId: string): Promise<string> {
  const token = generateToken()
  const { error } = await db().rpc('rotate_access_token', {
    p_participant_id: participantId,
    p_token_hash: hashToken(token, pepper()),
    p_ciphertext: encryptToken(token, encryptionKey(), participantId),
  })
  if (error) throw fromDbError(error)
  return participantLink(env().APP_URL, token)
}

/** Recupera o link atual (decifrando no servidor). null = sem link ativo. */
export async function recoverLink(participantId: string): Promise<string | null> {
  const row = must(
    await db()
      .from('participant_access_tokens')
      .select('token_ciphertext')
      .eq('participant_id', participantId)
      .is('revoked_at', null)
      .maybeSingle(),
  )
  if (!row) return null
  try {
    return participantLink(env().APP_URL, decryptToken(row.token_ciphertext, encryptionKey(), participantId))
  } catch {
    console.error('[querinoel] não foi possível decifrar link — chave trocada?')
    return null
  }
}

export async function revokeToken(participantId: string): Promise<void> {
  must(
    await db()
      .from('participant_access_tokens')
      .update({ revoked_at: new Date().toISOString() })
      .eq('participant_id', participantId)
      .is('revoked_at', null),
  )
}
