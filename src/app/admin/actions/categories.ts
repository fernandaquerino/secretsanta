'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { db } from '@/lib/supabase/admin'
import { requireAdmin, requireAdminEvent } from '@/lib/server/admin-auth'
import { AppError, action, must } from '@/lib/server/errors'
import { cancelDraw, runDraw } from '@/lib/server/draw-service'
import { rateLimit } from '@/lib/server/rate-limit'
import { categorySchema, firstError, restrictionSchema, uuid } from '@/lib/validation'
import type { ActionResult } from '@/lib/types'

async function ownCategory(id: string) {
  const ev = await requireAdminEvent()
  const cid = uuid.safeParse(id)
  if (!cid.success) throw new AppError('BAD_ID', 'Identificador inválido.')
  const row = must(await db().from('draw_categories').select('*').eq('id', cid.data).eq('event_id', ev.id).maybeSingle())
  if (!row) throw new AppError('NOT_FOUND', 'Modalidade não encontrada nesta edição.')
  return { ev, row }
}

export async function saveCategory(input: unknown): Promise<ActionResult<{ id: string }>> {
  return action(async () => {
    await requireAdmin()
    const ev = await requireAdminEvent()
    const parsed = categorySchema.safeParse(input)
    if (!parsed.success) throw new AppError('INVALID', firstError(parsed.error))
    const v = parsed.data
    const values = {
      name: v.name,
      kind: v.kind,
      description: v.description,
      rules: v.rules,
      min_value: v.minValue,
      max_value: v.maxValue,
      color: v.color,
      forbid_reciprocal: v.forbidReciprocal,
    }
    if (v.id) {
      await ownCategory(v.id)
      must(await db().from('draw_categories').update(values).eq('id', v.id))
      revalidatePath('/admin', 'layout')
      return { id: v.id }
    }
    const { count } = await db().from('draw_categories').select('id', { count: 'exact', head: true }).eq('event_id', ev.id)
    const created = must(await db().from('draw_categories').insert({ ...values, event_id: ev.id, sort_order: count ?? 0 }).select('id').single())
    revalidatePath('/admin', 'layout')
    return { id: created.id as string }
  }, 'Modalidade salva!')
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  return action(async () => {
    await requireAdmin()
    const { row } = await ownCategory(id)
    const current = must(await db().from('draws').select('id').eq('category_id', row.id).eq('status', 'current').maybeSingle())
    if (current) throw new AppError('LOCKED', 'Cancele o sorteio desta modalidade antes de apagá-la.')
    must(await db().from('draw_categories').delete().eq('id', row.id))
    revalidatePath('/admin', 'layout')
    return undefined
  }, 'Modalidade apagada.')
}

export async function setCategoryMembers(id: string, participantIds: string[]): Promise<ActionResult> {
  return action(async () => {
    await requireAdmin()
    const { ev, row } = await ownCategory(id)
    const ids = z.array(uuid).max(500).parse(participantIds)
    const valid = new Set(must(await db().from('participants').select('id').eq('event_id', ev.id)).map((p) => p.id as string))
    if (ids.some((p) => !valid.has(p))) throw new AppError('INVALID', 'Participante inválido.')
    const current = must(await db().from('category_participants').select('participant_id').eq('category_id', row.id)).map((r) => r.participant_id as string)
    const toAdd = ids.filter((p) => !current.includes(p))
    const toRemove = current.filter((p) => !ids.includes(p))
    if (toAdd.length) must(await db().from('category_participants').insert(toAdd.map((p) => ({ category_id: row.id, participant_id: p }))))
    if (toRemove.length) must(await db().from('category_participants').delete().eq('category_id', row.id).in('participant_id', toRemove))
    revalidatePath('/admin', 'layout')
    return undefined
  }, 'Participantes da modalidade atualizados!')
}

export async function addRestriction(input: unknown): Promise<ActionResult> {
  return action(async () => {
    await requireAdmin()
    const ev = await requireAdminEvent()
    const parsed = restrictionSchema.safeParse(input)
    if (!parsed.success) throw new AppError('INVALID', firstError(parsed.error))
    const v = parsed.data
    if (v.categoryId) await ownCategory(v.categoryId)
    const people = must(await db().from('participants').select('id').eq('event_id', ev.id).in('id', [v.giverId, v.receiverId]))
    if (people.length !== 2) throw new AppError('INVALID', 'Participante inválido.')
    must(
      await db().from('draw_restrictions').insert({
        event_id: ev.id,
        category_id: v.categoryId ?? null,
        giver_id: v.giverId,
        receiver_id: v.receiverId,
        bidirectional: v.bidirectional,
        note: v.note,
      }),
    )
    revalidatePath('/admin', 'layout')
    return undefined
  }, 'Restrição anotada. Treta evitada!')
}

export async function removeRestriction(id: string): Promise<ActionResult> {
  return action(async () => {
    await requireAdmin()
    const ev = await requireAdminEvent()
    const rid = uuid.parse(id)
    const row = must(await db().from('draw_restrictions').delete().eq('id', rid).eq('event_id', ev.id).select('id').maybeSingle())
    if (!row) throw new AppError('NOT_FOUND', 'Restrição não encontrada.')
    revalidatePath('/admin', 'layout')
    return undefined
  }, 'Restrição removida.')
}

/**
 * Sorteia (ou refaz) uma modalidade. O resultado NUNCA volta para o admin.
 * expectedDrawId: o sorteio atual que o admin está vendo (controle de concorrência).
 */
export async function drawCategory(id: string, expectedDrawId: string | null, allowRevealed: boolean): Promise<ActionResult<{ version: number; participants: number }>> {
  return action(async () => {
    const admin = await requireAdmin()
    await rateLimit('adminDraw')
    const { row } = await ownCategory(id)
    const expected = expectedDrawId ? uuid.parse(expectedDrawId) : null
    const out = await runDraw({ categoryId: row.id, expectedDrawId: expected, allowRevealed: !!allowRevealed, actorId: admin.userId })
    revalidatePath('/admin', 'layout')
    return { version: out.version, participants: out.participants }
  }, 'Sorteio feito! Ninguém viu nada, nem você. 🤫')
}

export async function cancelCategoryDraw(id: string, expectedDrawId: string, allowRevealed: boolean): Promise<ActionResult> {
  return action(async () => {
    await requireAdmin()
    await rateLimit('adminDraw')
    const { row } = await ownCategory(id)
    await cancelDraw({ categoryId: row.id, expectedDrawId: uuid.parse(expectedDrawId), allowRevealed: !!allowRevealed })
    revalidatePath('/admin', 'layout')
    return undefined
  }, 'Sorteio cancelado. A modalidade está destrancada.')
}
