/**
 * Autorização no servidor: acesso a fotos, revelação e edição de listas.
 * Supabase, sessão e rate limit são simulados; a lógica real é a do app.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeSupabase } from '../helpers/fake-supabase'

const EV = '00000000-0000-4000-8000-0000000000e1'
const EV2 = '00000000-0000-4000-8000-0000000000e2'
const ANA = '00000000-0000-4000-8000-00000000000a'
const BIA = '00000000-0000-4000-8000-00000000000b'
const CAU = '00000000-0000-4000-8000-00000000000c'
const CAT = '00000000-0000-4000-8000-0000000000c1'
const CAT2 = '00000000-0000-4000-8000-0000000000c2'
const OUT = '00000000-0000-4000-8000-00000000000f'

const state = vi.hoisted(() => ({
  db: null as unknown as ReturnType<typeof import('../helpers/fake-supabase').fakeSupabase>,
  session: null as unknown,
  admin: null as unknown,
  revealed: [] as Array<{ categoryId: string; receiverId: string }>,
}))

vi.mock('@/lib/supabase/admin', () => ({ db: () => state.db.client, bucket: () => state.db.client.storage.from() }))
vi.mock('@/lib/server/session', () => ({
  getParticipantSession: async () => state.session,
  requireParticipant: async () => {
    if (!state.session) throw Object.assign(new Error('UNAUTHORIZED'), {})
    return state.session
  },
}))
vi.mock('@/lib/server/admin-auth', () => ({ getAdmin: async () => state.admin }))
vi.mock('@/lib/server/assignments', () => ({ myRevealedReceivers: async () => state.revealed, myAssignmentStatuses: async () => new Map() }))
vi.mock('@/lib/server/rate-limit', () => ({ rateLimit: async () => undefined }))

function person(id: string, event = EV) {
  return { id, event_id: event, name: id.slice(-1).toUpperCase(), nickname: null, caricature_path: `caricatures/${id}.webp`, updated_at: 'x' }
}

function sessionFor(id: string, gallery = true) {
  return { tokenId: 't', participant: { id, eventId: EV }, event: { id: EV, features: { gallery, menu: true } } }
}

beforeEach(() => {
  state.db = fakeSupabase({
    participants: [person(ANA), person(BIA), person(CAU), person(OUT, EV2)],
    events: [{ id: EV, cover_path: 'cover/main.webp' }, { id: EV2, cover_path: 'cover/other.webp' }],
    family_photos: [
      { id: '00000000-0000-4000-8000-0000000000f1', event_id: EV, kind: 'shame', storage_path: 'family/1.jpg' },
      { id: '00000000-0000-4000-8000-0000000000f2', event_id: EV2, kind: 'shame', storage_path: 'family/2.jpg' },
    ],
    wishlist_items: [
      { id: '00000000-0000-4000-8000-0000000000d1', participant_id: BIA, category_id: null, photo_path: 'wish/1.jpg', name: 'Livro' },
      { id: '00000000-0000-4000-8000-0000000000d2', participant_id: BIA, category_id: CAT2, photo_path: 'wish/2.jpg', name: 'Meia' },
    ],
    draw_categories: [{ id: CAT, event_id: EV, name: 'Amigo do Bem', kind: 'bem', color: 'red', sort_order: 0 }],
    custom_messages: [],
    generated_media: [{ id: '00000000-0000-4000-8000-0000000000a1', participant_id: CAU, storage_path: 'gifs/c.gif' }],
    category_participants: [],
  })
  state.session = null
  state.admin = null
  state.revealed = []
})

describe('authorizeMedia', () => {
  it('sem sessão nem admin => nada', async () => {
    const { authorizeMedia } = await import('@/lib/server/access')
    expect(await authorizeMedia('caricature', ANA)).toBeNull()
    expect(await authorizeMedia('cover', EV)).toBeNull()
  })

  it('id malformado => nada (sem consultar o banco)', async () => {
    state.session = sessionFor(ANA)
    const { authorizeMedia } = await import('@/lib/server/access')
    expect(await authorizeMedia('caricature', '../../segredo')).toBeNull()
  })

  it('participante vê a PRÓPRIA caricatura, mas nenhuma outra antes de revelar', async () => {
    state.session = sessionFor(ANA)
    const { authorizeMedia } = await import('@/lib/server/access')
    expect(await authorizeMedia('caricature', ANA)).toBe(`caricatures/${ANA}.webp`)
    expect(await authorizeMedia('caricature', BIA)).toBeNull()
    expect(await authorizeMedia('caricature', CAU)).toBeNull()
  })

  it('depois de revelar, vê a caricatura SÓ de quem tirou', async () => {
    state.session = sessionFor(ANA)
    state.revealed = [{ categoryId: CAT, receiverId: BIA }]
    const { authorizeMedia } = await import('@/lib/server/access')
    expect(await authorizeMedia('caricature', BIA)).toBe(`caricatures/${BIA}.webp`)
    expect(await authorizeMedia('caricature', CAU)).toBeNull()
  })

  it('nunca entrega caricatura de participante de outra edição', async () => {
    state.session = sessionFor(ANA)
    state.revealed = [{ categoryId: CAT, receiverId: OUT }]
    const { authorizeMedia } = await import('@/lib/server/access')
    expect(await authorizeMedia('caricature', OUT)).toBeNull()
  })

  it('fotos da lista: só as da modalidade revelada (ou "todas")', async () => {
    state.session = sessionFor(ANA)
    state.revealed = [{ categoryId: CAT, receiverId: BIA }]
    const { authorizeMedia } = await import('@/lib/server/access')
    expect(await authorizeMedia('wishlist', '00000000-0000-4000-8000-0000000000d1')).toBe('wish/1.jpg')
    expect(await authorizeMedia('wishlist', '00000000-0000-4000-8000-0000000000d2')).toBeNull()
  })

  it('capa e fotos da família só do próprio evento, e galeria respeita o recurso', async () => {
    state.session = sessionFor(ANA)
    const { authorizeMedia } = await import('@/lib/server/access')
    expect(await authorizeMedia('cover', EV)).toBe('cover/main.webp')
    expect(await authorizeMedia('cover', EV2)).toBeNull()
    expect(await authorizeMedia('family', '00000000-0000-4000-8000-0000000000f1')).toBe('family/1.jpg')
    expect(await authorizeMedia('family', '00000000-0000-4000-8000-0000000000f2')).toBeNull()
    state.session = sessionFor(ANA, false)
    expect(await authorizeMedia('family', '00000000-0000-4000-8000-0000000000f1')).toBeNull()
  })

  it('GIF de convite: só o dono ou o admin', async () => {
    const { authorizeMedia } = await import('@/lib/server/access')
    state.session = sessionFor(ANA)
    expect(await authorizeMedia('gif', '00000000-0000-4000-8000-0000000000a1')).toBeNull()
    state.revealed = [{ categoryId: CAT, receiverId: CAU }]
    expect(await authorizeMedia('gif', '00000000-0000-4000-8000-0000000000a1')).toBeNull() // nem depois de revelar
    state.session = sessionFor(CAU)
    expect(await authorizeMedia('gif', '00000000-0000-4000-8000-0000000000a1')).toBe('gifs/c.gif')
  })

  it('admin acessa tudo', async () => {
    state.admin = { userId: 'u', email: 'a@b.c' }
    const { authorizeMedia } = await import('@/lib/server/access')
    expect(await authorizeMedia('caricature', BIA)).toBe(`caricatures/${BIA}.webp`)
    expect(await authorizeMedia('cover', EV2)).toBe('cover/other.webp')
  })
})

describe('revealAction', () => {
  it('consulta SEMPRE o participante da sessão, nunca um id vindo do cliente', async () => {
    state.session = sessionFor(ANA)
    state.db = fakeSupabase(state.db.tables, {
      reveal_assignment: (args) => ({ data: [{ receiver_id: args.p_participant_id === ANA ? BIA : CAU, revealed_at: '2026-12-10T10:00:00Z', first_time: true }], error: null }),
    })
    const { revealAction } = await import('@/app/eu/actions')
    const r = await revealAction(CAT)
    expect(r.ok).toBe(true)
    expect(state.db.rpcCalls[0]).toEqual({ fn: 'reveal_assignment', args: { p_participant_id: ANA, p_category_id: CAT } })
    if (r.ok) {
      expect(r.data.receiver.id).toBe(BIA)
      expect(r.data.receiver.caricatureUrl).toContain(`/api/media/caricature/${BIA}`)
      expect(JSON.stringify(r.data)).not.toContain('caricatures/') // nunca expõe caminho do storage
    }
  })

  it('modalidade de outro evento => não encontrada (sem chamar o banco de sorteio)', async () => {
    state.session = sessionFor(ANA)
    const { revealAction } = await import('@/app/eu/actions')
    const r = await revealAction(CAT2)
    expect(r.ok).toBe(false)
    expect(state.db.rpcCalls).toHaveLength(0)
  })

  it('sem sorteio => mensagem amigável', async () => {
    state.session = sessionFor(ANA)
    state.db = fakeSupabase(state.db.tables, { reveal_assignment: () => ({ data: null, error: { message: 'NO_ASSIGNMENT' } }) })
    const { revealAction } = await import('@/app/eu/actions')
    const r = await revealAction(CAT)
    expect(r).toMatchObject({ ok: false, code: 'NO_ASSIGNMENT' })
  })
})

describe('lista de desejos — proteção contra edição alheia', () => {
  it('não apaga item de outra pessoa', async () => {
    state.session = sessionFor(ANA)
    const { deleteWishlistItem } = await import('@/app/eu/actions')
    const r = await deleteWishlistItem('00000000-0000-4000-8000-0000000000d1')
    expect(r.ok).toBe(false)
    expect(state.db.tables.wishlist_items).toHaveLength(2)
  })

  it('não edita item de outra pessoa', async () => {
    state.session = sessionFor(ANA)
    const { saveWishlistItem } = await import('@/app/eu/actions')
    const fd = new FormData()
    fd.set('id', '00000000-0000-4000-8000-0000000000d1')
    fd.set('name', 'Hackeado')
    const r = await saveWishlistItem(fd)
    expect(r.ok).toBe(false)
    expect(state.db.tables.wishlist_items![0]!.name).toBe('Livro')
  })

  it('não vincula item a modalidade da qual não participa', async () => {
    state.session = sessionFor(ANA)
    const { saveWishlistItem } = await import('@/app/eu/actions')
    const fd = new FormData()
    fd.set('name', 'Bola')
    fd.set('categoryId', CAT)
    const r = await saveWishlistItem(fd)
    expect(r).toMatchObject({ ok: false, code: 'FORBIDDEN' })
  })

  it('cria item próprio com sucesso', async () => {
    state.session = sessionFor(ANA)
    const { saveWishlistItem } = await import('@/app/eu/actions')
    const fd = new FormData()
    fd.set('name', 'Panetone trufado')
    fd.set('approxPrice', '59,90')
    const r = await saveWishlistItem(fd)
    expect(r.ok).toBe(true)
    const mine = state.db.tables.wishlist_items!.filter((w) => w.participant_id === ANA)
    expect(mine).toHaveLength(1)
    expect(mine[0]).toMatchObject({ name: 'Panetone trufado', approx_price: 59.9 })
  })
})
