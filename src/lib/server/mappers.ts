import 'server-only'
import {
  type CategoryRecord,
  type CustomMessageRecord,
  type EventRecord,
  type FamilyPhotoRecord,
  type MenuItemRecord,
  type ParticipantRecord,
  type RestrictionRecord,
  type WishlistItemRecord,
} from '@/lib/types'

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>

const num = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v))

export function toEvent(r: Row): EventRecord {
  return {
    id: r.id,
    name: r.name,
    edition: r.edition,
    isActive: r.is_active,
    eventDate: r.event_date,
    eventTime: r.event_time ? String(r.event_time).slice(0, 5) : null,
    timezone: r.timezone,
    locationName: r.location_name,
    address: r.address,
    mapsUrl: r.maps_url,
    mainSlogan: r.main_slogan,
    secondarySlogan: r.secondary_slogan,
    welcomeTitle: r.welcome_title,
    welcomeMessage: r.welcome_message,
    rules: Array.isArray(r.rules) ? r.rules : [],
    giftValueNotes: r.gift_value_notes,
    wishlistDeadline: r.wishlist_deadline,
    coverPath: r.cover_path,
    forbidRepeatAcrossCategories: r.forbid_repeat_across_categories,
    features: { menu: true, gallery: true, sounds: true, music: false, confetti: true, ...(r.features ?? {}) },
    animationSettings: { revealSpeed: r.animation_settings?.revealSpeed ?? 'normal' },
    inviteMessage: r.invite_message,
    reminderMessage: r.reminder_message,
    gifSettings: {
      headline: r.gif_settings?.headline ?? 'ATENÇÃO, {apelido}!',
      kicker: r.gif_settings?.kicker ?? 'Seu amigo secreto foi sorteado!',
    },
    updatedAt: r.updated_at,
  }
}

export function toParticipant(r: Row): ParticipantRecord {
  return {
    id: r.id,
    eventId: r.event_id,
    name: r.name,
    nickname: r.nickname,
    phone: r.phone,
    caricaturePath: r.caricature_path,
    gifHeadline: r.gif_headline ?? null,
    gifKicker: r.gif_kicker ?? null,
    dontWant: r.dont_want,
    updatedAt: r.updated_at,
  }
}

export function toCategory(r: Row): CategoryRecord {
  return {
    id: r.id,
    eventId: r.event_id,
    name: r.name,
    kind: r.kind,
    description: r.description,
    rules: r.rules,
    minValue: num(r.min_value),
    maxValue: num(r.max_value),
    color: r.color,
    forbidReciprocal: r.forbid_reciprocal,
    sortOrder: r.sort_order,
  }
}

export function toRestriction(r: Row): RestrictionRecord {
  return {
    id: r.id,
    eventId: r.event_id,
    categoryId: r.category_id,
    giverId: r.giver_id,
    receiverId: r.receiver_id,
    bidirectional: r.bidirectional,
    note: r.note,
  }
}

export function toWishlistItem(r: Row): WishlistItemRecord {
  return {
    id: r.id,
    participantId: r.participant_id,
    categoryId: r.category_id,
    name: r.name,
    hasPhoto: !!r.photo_path,
    url: r.url,
    size: r.size,
    color: r.color,
    approxPrice: num(r.approx_price),
    notes: r.notes,
    sortOrder: r.sort_order,
    updatedAt: r.updated_at,
  }
}

export function toMenuItem(r: Row): MenuItemRecord {
  return {
    id: r.id,
    course: r.course,
    name: r.name,
    responsibleParticipantId: r.responsible_participant_id,
    responsibleName: r.responsible_name,
    notes: r.notes,
    createdByParticipantId: r.created_by_participant_id,
  }
}

export function toFamilyPhoto(r: Row): FamilyPhotoRecord {
  return { id: r.id, kind: r.kind, caption: r.caption, year: r.year, sticker: r.sticker, sortOrder: r.sort_order }
}

export function toMessage(r: Row): CustomMessageRecord {
  return { id: r.id, kind: r.kind, text: r.text, enabled: r.enabled }
}
