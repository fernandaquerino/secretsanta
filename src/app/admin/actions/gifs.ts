'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { bucket, db } from '@/lib/supabase/admin'
import { env } from '@/lib/env'
import { requireAdmin, requireAdminEvent } from '@/lib/server/admin-auth'
import { AppError, action, must } from '@/lib/server/errors'
import { downloadObject, removeObjects } from '@/lib/server/media'
import { rateLimit } from '@/lib/server/rate-limit'
import { sniffType } from '@/lib/uploads'
import { firstError, gifSettingsSchema, participantGifSchema, uuid } from '@/lib/validation'
import type { ActionResult } from '@/lib/types'

const MAX_GIF_BYTES = 10 * 1024 * 1024
const hashSchema = z.string().regex(/^[0-9a-f]{16,64}$/)

async function ownParticipant(id: string) {
  const ev = await requireAdminEvent()
  const pid = uuid.safeParse(id)
  if (!pid.success) throw new AppError('BAD_ID', 'Identificador inválido.')
  const row = must(await db().from('participants').select('id, caricature_path').eq('id', pid.data).eq('event_id', ev.id).maybeSingle())
  if (!row) throw new AppError('NOT_FOUND', 'Participante não encontrado nesta edição.')
  return { ev, row }
}

/** Frases padrão dos GIFs de convite (valem para todo mundo sem frase própria). */
export async function saveGifSettings(input: unknown): Promise<ActionResult> {
  return action(async () => {
    await requireAdmin()
    const ev = await requireAdminEvent()
    const parsed = gifSettingsSchema.safeParse(input)
    if (!parsed.success) throw new AppError('INVALID', firstError(parsed.error))
    must(await db().from('events').update({ gif_settings: parsed.data }).eq('id', ev.id))
    revalidatePath('/admin', 'layout')
    return undefined
  }, 'Frases salvas! Os GIFs antigos ficam marcados como desatualizados.')
}

export async function saveParticipantGifPhrases(id: string, input: unknown): Promise<ActionResult> {
  return action(async () => {
    await requireAdmin()
    const { row } = await ownParticipant(id)
    const parsed = participantGifSchema.safeParse(input)
    if (!parsed.success) throw new AppError('INVALID', firstError(parsed.error))
    must(await db().from('participants').update({ gif_headline: parsed.data.headline, gif_kicker: parsed.data.kicker }).eq('id', row.id))
    revalidatePath('/admin', 'layout')
    return undefined
  }, 'Frase personalizada salva!')
}

/**
 * Passo 1: URL de upload assinada para o bucket PRIVADO
 * (o GIF vai direto do navegador ao storage, sem passar pelo limite da Vercel).
 */
export async function prepareGifUpload(participantId: string): Promise<ActionResult<{ bucket: string; path: string; token: string }>> {
  return action(async () => {
    await requireAdmin()
    await rateLimit('upload')
    const { ev, row } = await ownParticipant(participantId)
    if (!row.caricature_path) throw new AppError('NO_ART', 'Cadastre a caricatura antes de gerar o GIF.')
    const path = `${ev.id}/gifs/${crypto.randomUUID()}.gif`
    const { data, error } = await bucket().createSignedUploadUrl(path)
    if (error || !data) throw new AppError('UPLOAD', 'Não consegui preparar o envio do GIF.')
    return { bucket: env().STORAGE_BUCKET, path, token: data.token }
  })
}

/** Passo 2: confere que é mesmo um GIF dentro do limite e registra (substituindo o anterior). */
export async function registerGif(participantId: string, path: string, hash: string): Promise<ActionResult<{ id: string; bytes: number }>> {
  return action(async () => {
    await requireAdmin()
    const { ev, row } = await ownParticipant(participantId)
    const okPath = new RegExp(`^${ev.id}/gifs/[0-9a-f-]{36}\\.gif$`).test(path)
    if (!okPath) throw new AppError('FORBIDDEN', 'Caminho inválido.')
    const h = hashSchema.parse(hash)
    const obj = await downloadObject(path)
    if (!obj) throw new AppError('UPLOAD', 'O GIF não chegou ao armazenamento. Tente de novo.')
    const bytes = new Uint8Array(obj.body)
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_GIF_BYTES || sniffType(bytes) !== 'image/gif') {
      await removeObjects([path])
      throw new AppError('BAD_FILE', 'Arquivo inválido: esperado um GIF de até 10 MB.')
    }
    const old = must(await db().from('generated_media').select('storage_path').eq('participant_id', row.id).eq('kind', 'invite_gif').maybeSingle())
    const saved = must(
      await db()
        .from('generated_media')
        .upsert(
          { event_id: ev.id, participant_id: row.id, kind: 'invite_gif', input_hash: h, storage_path: path, bytes: bytes.byteLength, created_at: new Date().toISOString() },
          { onConflict: 'participant_id,kind' },
        )
        .select('id')
        .single(),
    )
    if (old && old.storage_path !== path) await removeObjects([old.storage_path])
    revalidatePath('/admin', 'layout')
    return { id: saved.id as string, bytes: bytes.byteLength }
  })
}
