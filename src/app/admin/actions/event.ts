'use server'

import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { db } from '@/lib/supabase/admin'
import { ADMIN_EVENT_COOKIE, requireAdmin, requireAdminEvent } from '@/lib/server/admin-auth'
import { AppError, action, fromDbError, must } from '@/lib/server/errors'
import { removeObjects, storeImage } from '@/lib/server/media'
import { issueToken } from '@/lib/server/tokens-service'
import { rateLimit } from '@/lib/server/rate-limit'
import { eventSchema, firstError, newEditionSchema, uuid, type EventInput } from '@/lib/validation'
import type { ActionResult } from '@/lib/types'

export async function saveEvent(input: EventInput): Promise<ActionResult> {
  return action(async () => {
    await requireAdmin()
    const ev = await requireAdminEvent()
    const parsed = eventSchema.safeParse(input)
    if (!parsed.success) throw new AppError('INVALID', firstError(parsed.error))
    const v = parsed.data
    must(
      await db()
        .from('events')
        .update({
          name: v.name,
          edition: v.edition,
          event_date: v.eventDate,
          event_time: v.eventTime,
          location_name: v.locationName,
          address: v.address,
          maps_url: v.mapsUrl,
          main_slogan: v.mainSlogan,
          secondary_slogan: v.secondarySlogan,
          welcome_title: v.welcomeTitle,
          welcome_message: v.welcomeMessage,
          rules: v.rules,
          gift_value_notes: v.giftValueNotes,
          wishlist_deadline: v.wishlistDeadline ?? null,
          forbid_repeat_across_categories: v.forbidRepeatAcrossCategories,
          features: v.features,
          animation_settings: v.animationSettings,
          invite_message: v.inviteMessage,
          reminder_message: v.reminderMessage,
        })
        .eq('id', ev.id),
    )
    revalidatePath('/admin', 'layout')
    return undefined
  }, 'Configurações salvas! A farofa agradece.')
}

/** Capa da família (arte pronta, produzida fora do sistema). */
export async function uploadCover(fd: FormData): Promise<ActionResult> {
  return action(async () => {
    await requireAdmin()
    await rateLimit('upload')
    const ev = await requireAdminEvent()
    const path = await storeImage(fd.get('photo') as File | null, `${ev.id}/cover`, 'cover')
    must(await db().from('events').update({ cover_path: path }).eq('id', ev.id))
    await removeObjects([ev.coverPath])
    revalidatePath('/admin', 'layout')
    return undefined
  }, 'Capa da família atualizada! Que gente bonita.')
}

export async function removeCover(): Promise<ActionResult> {
  return action(async () => {
    await requireAdmin()
    const ev = await requireAdminEvent()
    must(await db().from('events').update({ cover_path: null }).eq('id', ev.id))
    await removeObjects([ev.coverPath])
    revalidatePath('/admin', 'layout')
    return undefined
  }, 'Capa removida.')
}

/** Cria uma nova edição (reutilização anual), copiando o que fizer sentido. */
export async function createEdition(input: unknown): Promise<ActionResult<{ id: string }>> {
  return action(async () => {
    await requireAdmin()
    const parsed = newEditionSchema.safeParse(input)
    if (!parsed.success) throw new AppError('INVALID', firstError(parsed.error))
    const v = parsed.data

    let base: Record<string, unknown> = {}
    if (v.copyFrom) {
      const src = must(await db().from('events').select('*').eq('id', v.copyFrom).single())
      const omit = new Set(['id', 'created_at', 'updated_at', 'is_active', 'cover_path'])
      base = Object.fromEntries(Object.entries(src).filter(([k]) => !omit.has(k)))
    }
    const created = must(
      await db()
        .from('events')
        .insert({ ...base, edition: v.edition, event_date: v.eventDate, wishlist_deadline: null, is_active: false })
        .select('id')
        .single(),
    )
    const newId = created.id as string

    if (v.copyFrom && (v.copyParticipants || v.copyCategories)) {
      const idMap = new Map<string, string>()
      if (v.copyParticipants) {
        // caricaturas não são copiadas: cada edição tem as suas
        const people = must(await db().from('participants').select('id, name, nickname, phone').eq('event_id', v.copyFrom))
        for (const p of people) {
          const np = must(
            await db()
              .from('participants')
              .insert({ event_id: newId, name: p.name, nickname: p.nickname, phone: p.phone })
              .select('id')
              .single(),
          )
          idMap.set(p.id, np.id)
          must(await db().from('invitations').insert({ participant_id: np.id, event_id: newId }))
          await issueToken(np.id)
        }
      }
      if (v.copyCategories) {
        const cats = must(await db().from('draw_categories').select('*').eq('event_id', v.copyFrom))
        for (const c of cats) {
          const nc = must(
            await db()
              .from('draw_categories')
              .insert({
                event_id: newId,
                name: c.name,
                kind: c.kind,
                description: c.description,
                rules: c.rules,
                min_value: c.min_value,
                max_value: c.max_value,
                color: c.color,
                forbid_reciprocal: c.forbid_reciprocal,
                sort_order: c.sort_order,
              })
              .select('id')
              .single(),
          )
          if (v.copyParticipants) {
            const mem = must(await db().from('category_participants').select('participant_id').eq('category_id', c.id))
            const rows = mem.filter((m) => idMap.has(m.participant_id)).map((m) => ({ category_id: nc.id, participant_id: idMap.get(m.participant_id)! }))
            if (rows.length) must(await db().from('category_participants').insert(rows))
          }
        }
      }
      if (v.copyParticipants) {
        const restr = must(await db().from('draw_restrictions').select('*').eq('event_id', v.copyFrom).is('category_id', null))
        const rows = restr
          .filter((r) => idMap.has(r.giver_id) && idMap.has(r.receiver_id))
          .map((r) => ({ event_id: newId, giver_id: idMap.get(r.giver_id), receiver_id: idMap.get(r.receiver_id), bidirectional: r.bidirectional, note: r.note }))
        if (rows.length) must(await db().from('draw_restrictions').insert(rows))
      }
    }

    if (v.activate) {
      const { error } = await db().rpc('activate_event', { p_event_id: newId })
      if (error) throw fromDbError(error)
    }
    ;(await cookies()).set(ADMIN_EVENT_COOKIE, newId, { httpOnly: true, sameSite: 'lax', path: '/admin', secure: process.env.NODE_ENV === 'production' })
    revalidatePath('/admin', 'layout')
    return { id: newId }
  }, 'Nova edição criada! Que comece o caos.')
}

export async function activateEdition(id: string): Promise<ActionResult> {
  return action(async () => {
    await requireAdmin()
    const eventId = uuid.parse(id)
    const { error } = await db().rpc('activate_event', { p_event_id: eventId })
    if (error) throw fromDbError(error)
    revalidatePath('/admin', 'layout')
    return undefined
  }, 'Edição ativada.')
}

/** Escolhe qual edição o painel está gerenciando (não muda a ativa). */
export async function switchEdition(id: string): Promise<ActionResult> {
  return action(async () => {
    await requireAdmin()
    const eventId = uuid.parse(id)
    ;(await cookies()).set(ADMIN_EVENT_COOKIE, eventId, { httpOnly: true, sameSite: 'lax', path: '/admin', secure: process.env.NODE_ENV === 'production' })
    revalidatePath('/admin', 'layout')
    return undefined
  })
}

export async function deleteEdition(id: string): Promise<ActionResult> {
  return action(async () => {
    await requireAdmin()
    const eventId = uuid.parse(id)
    const ev = must(await db().from('events').select('is_active').eq('id', eventId).maybeSingle())
    if (!ev) throw new AppError('NOT_FOUND', 'Edição não encontrada.')
    if (ev.is_active) throw new AppError('ACTIVE', 'Não dá pra apagar a edição ativa. Ative outra antes.')
    const { error } = await db().rpc('delete_event', { p_event_id: eventId })
    if (error) throw fromDbError(error)
    ;(await cookies()).delete(ADMIN_EVENT_COOKIE)
    revalidatePath('/admin', 'layout')
    return undefined
  }, 'Edição apagada.')
}
