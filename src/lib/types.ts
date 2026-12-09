/** Tipos de domínio (camelCase) compartilhados entre servidor e cliente. */

export interface EventFeatures {
  menu: boolean
  gallery: boolean
  sounds: boolean
  music: boolean
  confetti: boolean
}

export interface AnimationSettings {
  revealSpeed: 'fast' | 'normal' | 'dramatic'
}

export interface EventRecord {
  id: string
  name: string
  edition: string
  isActive: boolean
  eventDate: string // YYYY-MM-DD
  eventTime: string | null // HH:MM
  timezone: string
  locationName: string | null
  address: string | null
  mapsUrl: string | null
  mainSlogan: string
  secondarySlogan: string
  welcomeTitle: string
  welcomeMessage: string
  rules: string[]
  giftValueNotes: string | null
  wishlistDeadline: string | null
  /** capa da família (arte produzida externamente) */
  coverPath: string | null
  forbidRepeatAcrossCategories: boolean
  features: EventFeatures
  animationSettings: AnimationSettings
  inviteMessage: string
  reminderMessage: string
  /** frases padrão dos GIFs de convite */
  gifSettings: { headline: string; kicker: string }
  updatedAt: string
}

export interface ParticipantRecord {
  id: string
  eventId: string
  name: string
  nickname: string | null
  phone: string | null
  /** caricatura natalina individual (arte produzida externamente) */
  caricaturePath: string | null
  /** frases personalizadas do GIF (null = padrão do evento) */
  gifHeadline: string | null
  gifKicker: string | null
  dontWant: string | null
  updatedAt: string
}

export type CategoryKind = 'bem' | 'onca' | 'tradicional' | 'custom'
export type CategoryColor = 'red' | 'green' | 'gold' | 'pine'

export interface CategoryRecord {
  id: string
  eventId: string
  name: string
  kind: CategoryKind
  description: string | null
  rules: string | null
  minValue: number | null
  maxValue: number | null
  color: CategoryColor
  forbidReciprocal: boolean
  sortOrder: number
}

export interface RestrictionRecord {
  id: string
  eventId: string
  categoryId: string | null
  giverId: string
  receiverId: string
  bidirectional: boolean
  note: string | null
}

export interface WishlistItemRecord {
  id: string
  participantId: string
  categoryId: string | null
  name: string
  hasPhoto: boolean
  url: string | null
  size: string | null
  color: string | null
  approxPrice: number | null
  notes: string | null
  sortOrder: number
  updatedAt: string
}

export type MenuCourse = 'entradas' | 'principais' | 'acompanhamentos' | 'sobremesas' | 'bebidas'

export interface MenuItemRecord {
  id: string
  course: MenuCourse
  name: string
  responsibleParticipantId: string | null
  responsibleName: string | null
  notes: string | null
  createdByParticipantId: string | null
}

export interface FamilyPhotoRecord {
  id: string
  kind: 'extra' | 'shame'
  caption: string | null
  year: number | null
  sticker: string | null
  sortOrder: number
}

export type MessageKind = 'suspense' | 'reveal' | 'invite' | 'wishlist_saved' | 'empty_wishlist' | 'menu' | 'home'

export interface CustomMessageRecord {
  id: string
  kind: MessageKind
  text: string
  enabled: boolean
}

export type AttendanceStatus = 'yes' | 'no' | 'maybe'

/** Resultado de uma ação de servidor — nunca lança para o cliente. */
export type ActionResult<T = undefined> = { ok: true; data: T; message?: string } | { ok: false; error: string; code?: string }

/** Payload da revelação — só sai do servidor após o clique explícito. */
export interface RevealPayload {
  categoryId: string
  categoryName: string
  firstTime: boolean
  revealedAt: string
  phrase: string
  receiver: {
    id: string
    name: string
    nickname: string | null
    /** URL do proxy autenticado — só existe depois do clique em revelar */
    caricatureUrl: string | null
  }
}
