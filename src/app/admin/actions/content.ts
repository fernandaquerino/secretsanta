'use server'

import { revalidatePath } from 'next/cache'
import { db } from '@/lib/supabase/admin'
import { requireAdmin, requireAdminEvent } from '@/lib/server/admin-auth'
import { AppError, action, must } from '@/lib/server/errors'
import { removeObjects, storeImage } from '@/lib/server/media'
import { rateLimit } from '@/lib/server/rate-limit'
import { familyPhotoMetaSchema, firstError, menuItemSchema, messageSchema, uuid } from '@/lib/validation'
import type { ActionResult } from '@/lib/types'
import { z } from 'zod'

/* ------------------------------ cardápio ------------------------------ */

export async function saveMenuItem(input: unknown): Promise<ActionResult> {
  return action(async () => {
    await requireAdmin()
    const ev = await requireAdminEvent()
    const parsed = menuItemSchema.safeParse(input)
    if (!parsed.success) throw new AppError('INVALID', firstError(parsed.error))
    const v = parsed.data
    if (v.responsibleParticipantId) {
      const p = must(await db().from('participants').select('id').eq('id', v.responsibleParticipantId).eq('event_id', ev.id).maybeSingle())
      if (!p) throw new AppError('INVALID', 'Responsável inválido.')
    }
    const values = { course: v.course, name: v.name, notes: v.notes, responsible_participant_id: v.responsibleParticipantId ?? null, responsible_name: v.responsibleName }
    if (v.id) must(await db().from('menu_items').update(values).eq('id', v.id).eq('event_id', ev.id))
    else must(await db().from('menu_items').insert({ ...values, event_id: ev.id }))
    revalidatePath('/admin', 'layout')
    return undefined
  }, 'Prato salvo! 🍗')
}

export async function deleteMenuItem(id: string): Promise<ActionResult> {
  return action(async () => {
    await requireAdmin()
    const ev = await requireAdminEvent()
    must(await db().from('menu_items').delete().eq('id', uuid.parse(id)).eq('event_id', ev.id))
    revalidatePath('/admin', 'layout')
    return undefined
  }, 'Prato removido.')
}

/* --------------------------- fotos da família --------------------------- */

export async function uploadFamilyPhoto(fd: FormData): Promise<ActionResult> {
  return action(async () => {
    await requireAdmin()
    await rateLimit('upload')
    const ev = await requireAdminEvent()
    const kind = z.enum(['extra', 'shame']).parse(fd.get('kind'))
    const path = await storeImage(fd.get('photo') as File | null, `${ev.id}/family`, 'photo')
    const yearRaw = fd.get('year')
    must(
      await db().from('family_photos').insert({
        event_id: ev.id,
        kind,
        storage_path: path,
        caption: (fd.get('caption') as string | null)?.slice(0, 200) || null,
        year: yearRaw ? Number(yearRaw) || null : null,
        sticker: (fd.get('sticker') as string | null)?.slice(0, 40) || null,
      }),
    )
    revalidatePath('/admin', 'layout')
    return undefined
  }, 'Foto adicionada ao acervo!')
}

export async function updateFamilyPhoto(input: unknown): Promise<ActionResult> {
  return action(async () => {
    await requireAdmin()
    const ev = await requireAdminEvent()
    const parsed = familyPhotoMetaSchema.safeParse(input)
    if (!parsed.success) throw new AppError('INVALID', firstError(parsed.error))
    const v = parsed.data
    must(await db().from('family_photos').update({ caption: v.caption, year: v.year ?? null, sticker: v.sticker }).eq('id', v.id).eq('event_id', ev.id))
    revalidatePath('/admin', 'layout')
    return undefined
  }, 'Legenda salva!')
}

export async function deleteFamilyPhoto(id: string): Promise<ActionResult> {
  return action(async () => {
    await requireAdmin()
    const ev = await requireAdminEvent()
    const row = must(await db().from('family_photos').delete().eq('id', uuid.parse(id)).eq('event_id', ev.id).select('storage_path').maybeSingle())
    if (row) await removeObjects([row.storage_path])
    revalidatePath('/admin', 'layout')
    return undefined
  }, 'Foto apagada. A vergonha diminuiu.')
}

/* ------------------------------ frases ------------------------------ */

export async function addMessage(input: unknown): Promise<ActionResult> {
  return action(async () => {
    await requireAdmin()
    const ev = await requireAdminEvent()
    const parsed = messageSchema.safeParse(input)
    if (!parsed.success) throw new AppError('INVALID', firstError(parsed.error))
    must(await db().from('custom_messages').insert({ event_id: ev.id, kind: parsed.data.kind, text: parsed.data.text }))
    revalidatePath('/admin', 'layout')
    return undefined
  }, 'Frase adicionada! 😂')
}

export async function toggleMessage(id: string, enabled: boolean): Promise<ActionResult> {
  return action(async () => {
    await requireAdmin()
    const ev = await requireAdminEvent()
    must(await db().from('custom_messages').update({ enabled: !!enabled }).eq('id', uuid.parse(id)).eq('event_id', ev.id))
    revalidatePath('/admin', 'layout')
    return undefined
  })
}

export async function deleteMessage(id: string): Promise<ActionResult> {
  return action(async () => {
    await requireAdmin()
    const ev = await requireAdminEvent()
    must(await db().from('custom_messages').delete().eq('id', uuid.parse(id)).eq('event_id', ev.id))
    revalidatePath('/admin', 'layout')
    return undefined
  }, 'Frase apagada.')
}
