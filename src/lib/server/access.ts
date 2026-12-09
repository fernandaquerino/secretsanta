import 'server-only'
import { db } from '@/lib/supabase/admin'
import { getAdmin } from './admin-auth'
import { getParticipantSession } from './session'
import { myRevealedReceivers } from './assignments'

export type MediaKind = 'caricature' | 'cover' | 'family' | 'wishlist' | 'gif'

/**
 * Autoriza o acesso a um arquivo privado e devolve o caminho no storage.
 * Regras:
 *   admin        -> tudo
 *   participante -> a PRÓPRIA caricatura; a caricatura de quem ELE já
 *                   revelou (nunca antes do clique); capa e fotos da
 *                   família do próprio evento; fotos da própria lista e
 *                   da lista de quem revelou; o próprio GIF de convite
 *                   (que só tem a própria caricatura e o próprio nome).
 * Qualquer recusa responde como "não encontrado" (sem enumeração).
 */
export async function authorizeMedia(kind: MediaKind, id: string): Promise<string | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const admin = await getAdmin().catch(() => null)
  const session = admin ? null : await getParticipantSession()
  if (!admin && !session) return null
  const me = session?.participant

  switch (kind) {
    case 'caricature': {
      const { data } = await db().from('participants').select('id, event_id, caricature_path').eq('id', id).maybeSingle()
      if (!data?.caricature_path) return null
      if (admin) return data.caricature_path
      if (data.event_id !== session!.event.id) return null
      if (me!.id === id) return data.caricature_path
      const revealed = await myRevealedReceivers(me!.id)
      return revealed.some((r) => r.receiverId === id) ? data.caricature_path : null
    }
    case 'cover': {
      const { data } = await db().from('events').select('id, cover_path').eq('id', id).maybeSingle()
      if (!data?.cover_path) return null
      if (admin || session!.event.id === id) return data.cover_path
      return null
    }
    case 'family': {
      const { data } = await db().from('family_photos').select('event_id, kind, storage_path').eq('id', id).maybeSingle()
      if (!data) return null
      if (admin) return data.storage_path
      if (data.event_id !== session!.event.id) return null
      if (data.kind === 'shame' && !session!.event.features.gallery) return null
      return data.storage_path
    }
    case 'wishlist': {
      const { data } = await db().from('wishlist_items').select('participant_id, category_id, photo_path').eq('id', id).maybeSingle()
      if (!data?.photo_path) return null
      if (admin || data.participant_id === me!.id) return data.photo_path
      const revealed = await myRevealedReceivers(me!.id)
      const ok = revealed.some((r) => r.receiverId === data.participant_id && (data.category_id === null || data.category_id === r.categoryId))
      return ok ? data.photo_path : null
    }
    case 'gif': {
      const { data } = await db().from('generated_media').select('participant_id, storage_path').eq('id', id).maybeSingle()
      if (!data) return null
      if (admin || data.participant_id === me!.id) return data.storage_path
      return null
    }
    default:
      return null
  }
}

export const mediaUrl = (kind: MediaKind, id: string, version?: string | null) =>
  `/api/media/${kind}/${id}${version ? `?v=${encodeURIComponent(version)}` : ''}`
