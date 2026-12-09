import 'server-only'
import { db } from '@/lib/supabase/admin'
import { describeImpossible, expandForbidden, solveDraw, validateAssignments } from '@/lib/draw/algorithm'
import { AppError, fromDbError, must } from './errors'
import { toRestriction } from './mappers'

export interface DrawOutcome {
  drawId: string
  version: number
  participants: number
}

/**
 * Executa o sorteio de UMA modalidade inteiramente no servidor.
 * O resultado nunca é devolvido ao admin — apenas contagens.
 */
export async function runDraw(params: {
  categoryId: string
  expectedDrawId: string | null
  allowRevealed: boolean
  actorId: string
}): Promise<DrawOutcome> {
  const { categoryId } = params
  const category = must(
    await db().from('draw_categories').select('id, event_id, forbid_reciprocal').eq('id', categoryId).maybeSingle(),
  )
  if (!category) throw new AppError('CATEGORY_NOT_FOUND', 'Modalidade não encontrada.')

  const [members, restrictions, event] = await Promise.all([
    db().from('category_participants').select('participant_id, participant:participants!inner(name, nickname)').eq('category_id', categoryId),
    db()
      .from('draw_restrictions')
      .select('*')
      .eq('event_id', category.event_id)
      .or(`category_id.is.null,category_id.eq.${categoryId}`),
    db().from('events').select('forbid_repeat_across_categories').eq('id', category.event_id).single(),
  ])
  const memberRows = must(members)
  const people = memberRows.map((m) => m.participant_id as string)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const names = new Map(memberRows.map((m: any) => [m.participant_id as string, (m.participant?.nickname || m.participant?.name) as string]))

  let otherPairs: Array<{ giverId: string; receiverId: string }> = []
  if (must(event).forbid_repeat_across_categories) {
    const others = must(
      await db()
        .from('draw_assignments')
        .select('giver_id, receiver_id, draw:draws!inner(status, event_id, category_id)')
        .eq('draw.status', 'current')
        .eq('draw.event_id', category.event_id)
        .neq('category_id', categoryId),
    )
    otherPairs = others.map((o) => ({ giverId: o.giver_id as string, receiverId: o.receiver_id as string }))
  }

  const peopleSet = new Set(people)
  const relevant = must(restrictions)
    .map(toRestriction)
    .filter((r) => peopleSet.has(r.giverId) && peopleSet.has(r.receiverId))

  const input = {
    participants: people,
    forbidden: expandForbidden(relevant, otherPairs),
    forbidReciprocal: category.forbid_reciprocal as boolean,
  }
  const result = solveDraw(input)
  if (!result.ok) {
    throw new AppError('IMPOSSIBLE', describeImpossible(result.reason, (id) => names.get(id) ?? '???'))
  }
  const problems = validateAssignments(input, result.assignments)
  if (problems.length) {
    console.error('[querinoel] sorteio inválido descartado', problems.length)
    throw new AppError('INVALID', 'O sorteio gerou um resultado inválido e foi descartado. Tente de novo.')
  }

  const { data, error } = await db().rpc('perform_draw', {
    p_category_id: categoryId,
    p_assignments: result.assignments.map((a) => ({ giver_id: a.giver, receiver_id: a.receiver })),
    p_expected_draw_id: params.expectedDrawId,
    p_allow_revealed: params.allowRevealed,
    p_actor: params.actorId,
  })
  if (error) throw fromDbError(error)
  const out = data as { draw_id: string; version: number; participants: number }
  return { drawId: out.draw_id, version: out.version, participants: out.participants }
}

export async function cancelDraw(params: { categoryId: string; expectedDrawId: string; allowRevealed: boolean }) {
  const { error } = await db().rpc('cancel_draw', {
    p_category_id: params.categoryId,
    p_expected_draw_id: params.expectedDrawId,
    p_allow_revealed: params.allowRevealed,
  })
  if (error) throw fromDbError(error)
}
