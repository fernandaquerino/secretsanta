'use server'

import { revalidatePath } from 'next/cache'
import { db } from '@/lib/supabase/admin'
import { requireAdmin, requireAdminEvent } from '@/lib/server/admin-auth'
import { AppError, action, must } from '@/lib/server/errors'
import { removeObjects, storeImage } from '@/lib/server/media'
import { issueToken, recoverLink, revokeToken } from '@/lib/server/tokens-service'
import { rateLimit } from '@/lib/server/rate-limit'
import { firstError, participantSchema, uuid } from '@/lib/validation'
import type { ActionResult } from '@/lib/types'

async function ownParticipant(id: string) {
  const ev = await requireAdminEvent()
  const pid = uuid.safeParse(id)
  if (!pid.success) throw new AppError('BAD_ID', 'Identificador inválido.')
  const row = must(await db().from('participants').select('*').eq('id', pid.data).eq('event_id', ev.id).maybeSingle())
  if (!row) throw new AppError('NOT_FOUND', 'Participante não encontrado nesta edição.')
  return { ev, row }
}

/** Cria/edita participante e suas modalidades (respeitando travas de sorteio). */
export async function saveParticipant(input: unknown): Promise<ActionResult<{ id: string }>> {
  return action(async () => {
    await requireAdmin()
    const ev = await requireAdminEvent()
    const parsed = participantSchema.safeParse(input)
    if (!parsed.success) throw new AppError('INVALID', firstError(parsed.error))
    const v = parsed.data

    const validCats = must(await db().from('draw_categories').select('id').eq('event_id', ev.id)).map((c) => c.id as string)
    if (v.categoryIds.some((c) => !validCats.includes(c))) throw new AppError('INVALID', 'Modalidade inválida.')

    let id = v.id ?? null
    const values = { name: v.name, nickname: v.nickname, phone: v.phone }
    if (id) {
      await ownParticipant(id)
      must(await db().from('participants').update(values).eq('id', id))
    } else {
      const created = must(await db().from('participants').insert({ ...values, event_id: ev.id }).select('id').single())
      id = created.id as string
      must(await db().from('invitations').insert({ participant_id: id, event_id: ev.id }))
      await issueToken(id)
    }

    // modalidades: diferença (o banco bloqueia mudanças em modalidades já sorteadas)
    const current = must(await db().from('category_participants').select('category_id').eq('participant_id', id)).map((r) => r.category_id as string)
    const toAdd = v.categoryIds.filter((c) => !current.includes(c))
    const toRemove = current.filter((c) => !v.categoryIds.includes(c))
    if (toAdd.length) must(await db().from('category_participants').insert(toAdd.map((c) => ({ category_id: c, participant_id: id }))))
    if (toRemove.length) must(await db().from('category_participants').delete().eq('participant_id', id).in('category_id', toRemove))

    revalidatePath('/admin', 'layout')
    return { id }
  }, 'Envolvido salvo! Mais um pra bagunça.')
}

export async function deleteParticipant(id: string): Promise<ActionResult> {
  return action(async () => {
    await requireAdmin()
    const { row } = await ownParticipant(id)
    const inDraw = must(
      await db().from('draw_assignments').select('id, draw:draws!inner(status)').eq('draw.status', 'current').or(`giver_id.eq.${row.id},receiver_id.eq.${row.id}`).limit(1),
    )
    if (inDraw.length) throw new AppError('LOCKED', 'Essa pessoa já está num sorteio. Cancele o sorteio da modalidade antes de remover.')
    const wishPhotos = must(await db().from('wishlist_items').select('photo_path').eq('participant_id', row.id))
    const gifs = must(await db().from('generated_media').select('storage_path').eq('participant_id', row.id))
    must(await db().from('participants').delete().eq('id', row.id))
    await removeObjects([row.caricature_path, ...wishPhotos.map((w) => w.photo_path), ...gifs.map((g) => g.storage_path)])
    revalidatePath('/admin', 'layout')
    return undefined
  }, 'Removido. Menos um prato na mesa.')
}

/** Cadastra/substitui a caricatura natalina (arte pronta) do participante. */
export async function uploadCaricature(id: string, fd: FormData): Promise<ActionResult> {
  return action(async () => {
    await requireAdmin()
    await rateLimit('upload')
    const { ev, row } = await ownParticipant(id)
    const path = await storeImage(fd.get('caricature') as File | null, `${ev.id}/caricatures`, 'caricature')
    must(await db().from('participants').update({ caricature_path: path }).eq('id', row.id))
    await removeObjects([row.caricature_path])
    revalidatePath('/admin', 'layout')
    return undefined
  }, 'Caricatura salva! Ficou a cara da pessoa. 🎅')
}

export async function removeCaricature(id: string): Promise<ActionResult> {
  return action(async () => {
    await requireAdmin()
    const { row } = await ownParticipant(id)
    must(await db().from('participants').update({ caricature_path: null }).eq('id', row.id))
    await removeObjects([row.caricature_path])
    revalidatePath('/admin', 'layout')
    return undefined
  }, 'Caricatura removida.')
}

/** Copia o link atual (decifrado no servidor). */
export async function getParticipantLink(id: string): Promise<ActionResult<{ link: string | null }>> {
  return action(async () => {
    await requireAdmin()
    const { row } = await ownParticipant(id)
    return { link: await recoverLink(row.id) }
  })
}

/** Gera link novo — o antigo para de funcionar imediatamente. */
export async function regenerateParticipantLink(id: string): Promise<ActionResult<{ link: string }>> {
  return action(async () => {
    await requireAdmin()
    const { row } = await ownParticipant(id)
    const link = await issueToken(row.id)
    revalidatePath('/admin', 'layout')
    return { link }
  }, 'Link novo gerado! O antigo já era.')
}

export async function revokeParticipantLink(id: string): Promise<ActionResult> {
  return action(async () => {
    await requireAdmin()
    const { row } = await ownParticipant(id)
    await revokeToken(row.id)
    revalidatePath('/admin', 'layout')
    return undefined
  }, 'Link revogado. Ninguém entra mais com ele.')
}
