import 'server-only'
import { db } from '@/lib/supabase/admin'
import { must } from './errors'
import { toCategory, toFamilyPhoto, toMenuItem, toMessage, toWishlistItem } from './mappers'
import { myAssignmentStatuses } from './assignments'
import type { CategoryRecord, CustomMessageRecord, EventRecord } from '@/lib/types'
import { zonedToUtc } from '@/lib/dates'

export async function myCategories(participantId: string): Promise<CategoryRecord[]> {
  const rows = must(
    await db().from('category_participants').select('category:draw_categories!inner(*)').eq('participant_id', participantId),
  )
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return rows.map((r: any) => toCategory(r.category)).sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
}

export async function eventMessages(eventId: string): Promise<CustomMessageRecord[]> {
  return must(await db().from('custom_messages').select('*').eq('event_id', eventId).order('sort_order')).map(toMessage)
}

export function eventTargetIso(ev: EventRecord): string {
  return zonedToUtc(ev.eventDate, ev.eventTime ?? '00:00', ev.timezone).toISOString()
}

export async function loadHome(participantId: string, ev: EventRecord) {
  const [categories, statuses, wishCount, attendance, extras, messages] = await Promise.all([
    myCategories(participantId),
    myAssignmentStatuses(participantId),
    db().from('wishlist_items').select('id', { count: 'exact', head: true }).eq('participant_id', participantId),
    db().from('event_attendance').select('status, companions').eq('participant_id', participantId).maybeSingle(),
    db().from('family_photos').select('*').eq('event_id', ev.id).eq('kind', 'extra').order('sort_order').limit(6),
    eventMessages(ev.id),
  ])
  return {
    categories: categories.map((c) => ({
      ...c,
      drawn: statuses.get(c.id)?.drawn ?? false,
      revealed: statuses.get(c.id)?.revealed ?? false,
    })),
    wishlistCount: wishCount.count ?? 0,
    attendance: attendance.data as { status: 'yes' | 'no' | 'maybe'; companions: number } | null,
    extras: must(extras).map(toFamilyPhoto),
    messages,
  }
}

export async function myWishlist(participantId: string) {
  return must(
    await db().from('wishlist_items').select('*').eq('participant_id', participantId).order('sort_order').order('created_at'),
  ).map(toWishlistItem)
}

export async function menuForEvent(eventId: string) {
  return must(await db().from('menu_items').select('*').eq('event_id', eventId).order('sort_order').order('created_at')).map(toMenuItem)
}

export async function participantsBasic(eventId: string) {
  return must(await db().from('participants').select('id, name, nickname').eq('event_id', eventId).order('name')) as Array<{
    id: string
    name: string
    nickname: string | null
  }>
}
