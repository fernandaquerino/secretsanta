import 'server-only'
import { cache } from 'react'
import { db } from '@/lib/supabase/admin'
import { must } from './errors'

export interface MyAssignmentStatus {
  categoryId: string
  drawn: boolean
  revealed: boolean
}

/** Status das MINHAS atribuições, sem dizer quem é o sorteado. */
export async function myAssignmentStatuses(participantId: string): Promise<Map<string, MyAssignmentStatus>> {
  const rows = must(
    await db()
      .from('draw_assignments')
      .select('category_id, revealed_at, draw:draws!inner(status)')
      .eq('giver_id', participantId)
      .eq('draw.status', 'current'),
  )
  const map = new Map<string, MyAssignmentStatus>()
  for (const r of rows) map.set(r.category_id, { categoryId: r.category_id, drawn: true, revealed: !!r.revealed_at })
  return map
}

/**
 * Pessoas que EU já revelei (por modalidade). Usado para autorizar fotos e
 * listas de desejos do meu amigo secreto. Só conta revelações explícitas.
 */
export const myRevealedReceivers = cache(async (participantId: string) => {
  const rows = must(
    await db()
      .from('draw_assignments')
      .select('category_id, receiver_id, revealed_at, draw:draws!inner(status)')
      .eq('giver_id', participantId)
      .eq('draw.status', 'current')
      .not('revealed_at', 'is', null),
  )
  return rows.map((r) => ({ categoryId: r.category_id as string, receiverId: r.receiver_id as string }))
})
