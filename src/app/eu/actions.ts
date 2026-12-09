'use server'

import { db } from '@/lib/supabase/admin'
import { requireParticipant } from '@/lib/server/session'
import { rateLimit } from '@/lib/server/rate-limit'
import { AppError, action, fromDbError, must } from '@/lib/server/errors'
import { toCategory, toParticipant, toWishlistItem } from '@/lib/server/mappers'
import { mediaUrl } from '@/lib/server/access'
import { removeObjects, storeImage } from '@/lib/server/media'
import { eventMessages, myCategories } from '@/lib/server/participant-data'
import { phrasePool, pick } from '@/lib/phrases'
import {
  attendanceSchema,
  dontWantSchema,
  firstError,
  formToObject,
  menuItemSchema,
  uuid,
  wishlistItemSchema,
} from '@/lib/validation'
import type { ActionResult, RevealPayload, WishlistItemRecord } from '@/lib/types'

function parseId(v: unknown): string {
  const r = uuid.safeParse(v)
  if (!r.success) throw new AppError('BAD_ID', 'Identificador inválido.')
  return r.data
}

/**
 * Revelação: a ÚNICA forma de um participante saber quem tirou.
 * Só consulta a atribuição do próprio participante autenticado.
 */
export async function revealAction(categoryId: string): Promise<ActionResult<RevealPayload>> {
  return action(async () => {
    await rateLimit('reveal')
    const s = await requireParticipant()
    const id = parseId(categoryId)

    const category = must(await db().from('draw_categories').select('*').eq('id', id).eq('event_id', s.event.id).maybeSingle())
    if (!category) throw new AppError('NOT_FOUND', 'Modalidade não encontrada.')

    const { data, error } = await db().rpc('reveal_assignment', { p_participant_id: s.participant.id, p_category_id: id })
    if (error) throw fromDbError(error)
    const row = (data as Array<{ receiver_id: string; revealed_at: string; first_time: boolean }>)[0]
    if (!row) throw new AppError('NO_ASSIGNMENT', 'Ainda não tem sorteio pra você nessa modalidade.')

    const receiverRow = must(await db().from('participants').select('*').eq('id', row.receiver_id).eq('event_id', s.event.id).single())
    const receiver = toParticipant(receiverRow)
    const messages = await eventMessages(s.event.id)

    return {
      categoryId: id,
      categoryName: toCategory(category).name,
      firstTime: row.first_time,
      revealedAt: row.revealed_at,
      phrase: pick(phrasePool('reveal', messages)),
      receiver: {
        id: receiver.id,
        name: receiver.name,
        nickname: receiver.nickname,
        caricatureUrl: receiver.caricaturePath ? mediaUrl('caricature', receiver.id, receiver.updatedAt) : null,
      },
    }
  })
}

/* ------------------------------------------------------------------ */
/* Lista de exigências                                                 */
/* ------------------------------------------------------------------ */

export async function saveWishlistItem(fd: FormData): Promise<ActionResult<{ item: WishlistItemRecord; phrase: string }>> {
  return action(async () => {
    await rateLimit('participantWrite')
    const s = await requireParticipant()
    const raw = formToObject(fd)
    const parsed = wishlistItemSchema.safeParse({ ...raw, removePhoto: raw.removePhoto === 'true' })
    if (!parsed.success) throw new AppError('INVALID', firstError(parsed.error))
    const input = parsed.data

    if (input.categoryId) {
      const mine = await myCategories(s.participant.id)
      if (!mine.some((c) => c.id === input.categoryId)) throw new AppError('FORBIDDEN', 'Você não participa dessa modalidade.')
    }

    let existing: { id: string; photo_path: string | null } | null = null
    if (input.id) {
      existing = must(
        await db().from('wishlist_items').select('id, photo_path').eq('id', input.id).eq('participant_id', s.participant.id).maybeSingle(),
      )
      if (!existing) throw new AppError('NOT_FOUND', 'Esse pedido não existe (ou não é seu).')
    } else {
      const { count } = await db().from('wishlist_items').select('id', { count: 'exact', head: true }).eq('participant_id', s.participant.id)
      if ((count ?? 0) >= 40) throw new AppError('LIMIT', 'Calma! 40 pedidos já é coisa demais até pro Papai Noel.')
    }

    const photo = fd.get('photo')
    let photoPath: string | null | undefined = undefined
    if (photo instanceof File && photo.size > 0) {
      await rateLimit('upload')
      photoPath = await storeImage(photo, `${s.event.id}/wishlist`, 'wishlist')
    } else if (input.removePhoto) {
      photoPath = null
    }

    const values: Record<string, unknown> = {
      name: input.name,
      url: input.url,
      size: input.size,
      color: input.color,
      approx_price: input.approxPrice,
      notes: input.notes,
      category_id: input.categoryId ?? null,
    }
    if (photoPath !== undefined) values.photo_path = photoPath

    const row = existing
      ? must(await db().from('wishlist_items').update(values).eq('id', existing.id).eq('participant_id', s.participant.id).select('*').single())
      : must(await db().from('wishlist_items').insert({ ...values, participant_id: s.participant.id }).select('*').single())

    if (existing && photoPath !== undefined && existing.photo_path) await removeObjects([existing.photo_path])

    const messages = await eventMessages(s.event.id)
    return { item: toWishlistItem(row), phrase: pick(phrasePool('wishlist_saved', messages)) }
  })
}

export async function deleteWishlistItem(id: string): Promise<ActionResult> {
  return action(async () => {
    await rateLimit('participantWrite')
    const s = await requireParticipant()
    const itemId = parseId(id)
    const row = must(
      await db().from('wishlist_items').delete().eq('id', itemId).eq('participant_id', s.participant.id).select('photo_path').maybeSingle(),
    )
    if (!row) throw new AppError('NOT_FOUND', 'Esse pedido não existe (ou não é seu).')
    await removeObjects([row.photo_path])
    return undefined
  }, 'Pedido apagado. O Papai Noel agradece a economia.')
}

export async function saveDontWant(text: string): Promise<ActionResult> {
  return action(async () => {
    await rateLimit('participantWrite')
    const s = await requireParticipant()
    const parsed = dontWantSchema.safeParse({ dontWant: text })
    if (!parsed.success) throw new AppError('INVALID', firstError(parsed.error))
    must(await db().from('participants').update({ dont_want: parsed.data.dontWant }).eq('id', s.participant.id))
    return undefined
  }, 'Anotado! Ninguém vai te dar isso. (Assim esperamos.)')
}

/* ------------------------------------------------------------------ */
/* Presença                                                            */
/* ------------------------------------------------------------------ */

export async function saveAttendance(input: { status: string; companions: number; note?: string | null }): Promise<ActionResult> {
  return action(async () => {
    await rateLimit('participantWrite')
    const s = await requireParticipant()
    const parsed = attendanceSchema.safeParse(input)
    if (!parsed.success) throw new AppError('INVALID', firstError(parsed.error))
    must(
      await db()
        .from('event_attendance')
        .upsert(
          {
            participant_id: s.participant.id,
            event_id: s.event.id,
            status: parsed.data.status,
            companions: parsed.data.status === 'yes' ? parsed.data.companions : 0,
            note: parsed.data.note,
          },
          { onConflict: 'participant_id' },
        ),
    )
    return undefined
  }, input.status === 'yes' ? 'Presença confirmada! Prepara o estômago. 🍗' : input.status === 'no' ? 'Que pena! Vamos guardar um pratinho (mentira).' : 'Anotado o "talvez". Sabemos que é sim.')
}

/* ------------------------------------------------------------------ */
/* Cardápio colaborativo                                               */
/* ------------------------------------------------------------------ */

export async function addMyDish(input: { course: string; name: string; notes?: string | null }): Promise<ActionResult> {
  return action(async () => {
    await rateLimit('participantWrite')
    const s = await requireParticipant()
    if (!s.event.features.menu) throw new AppError('DISABLED', 'O cardápio está desligado.')
    const parsed = menuItemSchema.safeParse({ ...input })
    if (!parsed.success) throw new AppError('INVALID', firstError(parsed.error))
    must(
      await db().from('menu_items').insert({
        event_id: s.event.id,
        course: parsed.data.course,
        name: parsed.data.name,
        notes: parsed.data.notes,
        responsible_participant_id: s.participant.id,
        created_by_participant_id: s.participant.id,
      }),
    )
    return undefined
  }, 'Prato anotado! A família agradece (e vai cobrar).')
}

export async function removeMyDish(id: string): Promise<ActionResult> {
  return action(async () => {
    await rateLimit('participantWrite')
    const s = await requireParticipant()
    const dishId = parseId(id)
    const row = must(
      await db().from('menu_items').delete().eq('id', dishId).eq('created_by_participant_id', s.participant.id).select('id').maybeSingle(),
    )
    if (!row) throw new AppError('NOT_FOUND', 'Só dá pra remover pratos que você mesmo cadastrou.')
    return undefined
  }, 'Prato removido.')
}
