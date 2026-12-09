'use server'

import { revalidatePath } from 'next/cache'
import { db } from '@/lib/supabase/admin'
import { requireAdmin, requireAdminEvent } from '@/lib/server/admin-auth'
import { AppError, action, must } from '@/lib/server/errors'
import { uuid } from '@/lib/validation'
import type { ActionResult } from '@/lib/types'

async function ensure(participantId: string) {
  const ev = await requireAdminEvent()
  const id = uuid.parse(participantId)
  const p = must(await db().from('participants').select('id').eq('id', id).eq('event_id', ev.id).maybeSingle())
  if (!p) throw new AppError('NOT_FOUND', 'Participante não encontrado.')
  const inv = must(await db().from('invitations').select('*').eq('participant_id', id).maybeSingle())
  if (!inv) must(await db().from('invitations').insert({ participant_id: id, event_id: ev.id }))
  return { id, inv }
}

/** Marcação MANUAL — abrir o WhatsApp nunca marca nada sozinho. */
export async function setInviteSent(participantId: string, sent: boolean): Promise<ActionResult> {
  return action(async () => {
    await requireAdmin()
    const { id } = await ensure(participantId)
    must(await db().from('invitations').update({ status: sent ? 'sent' : 'pending', sent_at: sent ? new Date().toISOString() : null }).eq('participant_id', id))
    revalidatePath('/admin', 'layout')
    return undefined
  }, sent ? 'Marcado como enviado. ✅' : 'Voltou pra pendente.')
}

export async function registerReminder(participantId: string): Promise<ActionResult> {
  return action(async () => {
    await requireAdmin()
    const { id, inv } = await ensure(participantId)
    must(
      await db()
        .from('invitations')
        .update({ reminder_count: (inv?.reminder_count ?? 0) + 1, last_reminder_at: new Date().toISOString() })
        .eq('participant_id', id),
    )
    revalidatePath('/admin', 'layout')
    return undefined
  }, 'Lembrete registrado. ⏰')
}
