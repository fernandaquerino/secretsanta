import 'server-only'
import { db } from '@/lib/supabase/admin'
import { must } from './errors'
import { toCategory, toEvent, toParticipant, toRestriction } from './mappers'
import type { CategoryRecord, ParticipantRecord } from '@/lib/types'

export interface ParticipantRow extends ParticipantRecord {
  categoryIds: string[]
  hasLink: boolean
  linkCreatedAt: string | null
  linkLastUsedAt: string | null
  invitation: { status: 'pending' | 'sent'; sentAt: string | null; reminderCount: number; lastReminderAt: string | null }
  attendance: 'yes' | 'no' | 'maybe' | null
  wishlistCount: number
  /** quantas atribuições DESTA pessoa (como quem dá) já foram abertas — sem dizer quem */
  revealedCount: number
  assignedCount: number
  gif: { id: string; hash: string; createdAt: string; bytes: number } | null
}

/** Lista para o painel. NUNCA inclui com quem cada um saiu. */
export async function listParticipants(eventId: string): Promise<ParticipantRow[]> {
  const [people, members, tokens, invites, attendance, wishes, assignments, gifs] = await Promise.all([
    db().from('participants').select('*').eq('event_id', eventId).order('name'),
    db().from('category_participants').select('category_id, participant_id, category:draw_categories!inner(event_id)').eq('category.event_id', eventId),
    db().from('participant_access_tokens').select('participant_id, created_at, last_used_at, participant:participants!inner(event_id)').eq('participant.event_id', eventId).is('revoked_at', null),
    db().from('invitations').select('*').eq('event_id', eventId),
    db().from('event_attendance').select('participant_id, status').eq('event_id', eventId),
    db().from('wishlist_items').select('participant_id, participant:participants!inner(event_id)').eq('participant.event_id', eventId),
    db().from('draw_assignments').select('giver_id, revealed_at, draw:draws!inner(status, event_id)').eq('draw.status', 'current').eq('draw.event_id', eventId),
    db().from('generated_media').select('id, participant_id, input_hash, created_at, bytes').eq('event_id', eventId).eq('kind', 'invite_gif'),
  ])
  const gifBy = new Map(must(gifs).map((g) => [g.participant_id as string, g]))
  const byP = <T extends { participant_id: string }>(rows: T[]) => {
    const m = new Map<string, T[]>()
    for (const r of rows) m.set(r.participant_id, [...(m.get(r.participant_id) ?? []), r])
    return m
  }
  const mem = byP(must(members))
  const tok = new Map(must(tokens).map((t) => [t.participant_id as string, t]))
  const inv = new Map(must(invites).map((i) => [i.participant_id as string, i]))
  const att = new Map(must(attendance).map((a) => [a.participant_id as string, a.status as 'yes' | 'no' | 'maybe']))
  const wish = byP(must(wishes))
  const asg = new Map<string, { total: number; revealed: number }>()
  for (const a of must(assignments)) {
    const cur = asg.get(a.giver_id) ?? { total: 0, revealed: 0 }
    cur.total++
    if (a.revealed_at) cur.revealed++
    asg.set(a.giver_id, cur)
  }
  return must(people).map((row) => {
    const p = toParticipant(row)
    const t = tok.get(p.id)
    const i = inv.get(p.id)
    return {
      ...p,
      categoryIds: (mem.get(p.id) ?? []).map((m) => m.category_id as string),
      hasLink: !!t,
      linkCreatedAt: t?.created_at ?? null,
      linkLastUsedAt: t?.last_used_at ?? null,
      invitation: {
        status: (i?.status as 'pending' | 'sent') ?? 'pending',
        sentAt: i?.sent_at ?? null,
        reminderCount: i?.reminder_count ?? 0,
        lastReminderAt: i?.last_reminder_at ?? null,
      },
      attendance: att.get(p.id) ?? null,
      wishlistCount: wish.get(p.id)?.length ?? 0,
      revealedCount: asg.get(p.id)?.revealed ?? 0,
      assignedCount: asg.get(p.id)?.total ?? 0,
      gif: gifBy.has(p.id)
        ? { id: gifBy.get(p.id)!.id, hash: gifBy.get(p.id)!.input_hash, createdAt: gifBy.get(p.id)!.created_at, bytes: gifBy.get(p.id)!.bytes }
        : null,
    }
  })
}

export interface CategoryOverview extends CategoryRecord {
  members: number
  restrictions: number
  drawId: string | null
  drawVersion: number | null
  drawnAt: string | null
  revealed: number
}

export async function listCategories(eventId: string): Promise<CategoryOverview[]> {
  const [cats, overview] = await Promise.all([
    db().from('draw_categories').select('*').eq('event_id', eventId).order('sort_order').order('created_at'),
    db().rpc('category_overview', { p_event_id: eventId }),
  ])
  const ov = new Map(
    must(overview as { data: Array<Record<string, unknown>>; error: null }).map((o) => [o.category_id as string, o]),
  )
  return must(cats).map((c) => {
    const o = ov.get(c.id)
    return {
      ...toCategory(c),
      members: Number(o?.members ?? 0),
      restrictions: Number(o?.restrictions ?? 0),
      drawId: (o?.draw_id as string) ?? null,
      drawVersion: (o?.draw_version as number) ?? null,
      drawnAt: (o?.drawn_at as string) ?? null,
      revealed: Number(o?.revealed ?? 0),
    }
  })
}

export async function categoryDetail(eventId: string, categoryId: string) {
  const cats = await listCategories(eventId)
  const category = cats.find((c) => c.id === categoryId)
  if (!category) return null
  const [members, restrictions, people] = await Promise.all([
    db().from('category_participants').select('participant_id').eq('category_id', categoryId),
    db().from('draw_restrictions').select('*').eq('event_id', eventId).or(`category_id.is.null,category_id.eq.${categoryId}`).order('created_at'),
    db().from('participants').select('id, name, nickname').eq('event_id', eventId).order('name'),
  ])
  return {
    category,
    allCategories: cats,
    memberIds: must(members).map((m) => m.participant_id as string),
    restrictions: must(restrictions).map(toRestriction),
    people: must(people) as Array<{ id: string; name: string; nickname: string | null }>,
  }
}

export async function eventStats(eventId: string) {
  const { data } = await db().rpc('event_stats', { p_event_id: eventId })
  return (data ?? {}) as Record<string, number>
}

export async function listEvents() {
  return must(await db().from('events').select('*').order('event_date', { ascending: false })).map(toEvent)
}
