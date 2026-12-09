import { authorizeMedia, type MediaKind } from '@/lib/server/access'
import { downloadObject } from '@/lib/server/media'

const KINDS: MediaKind[] = ['caricature', 'cover', 'family', 'wishlist', 'gif']

/** Proxy autenticado para o storage privado. Nunca expõe URLs públicas. */
export async function GET(_req: Request, ctx: RouteContext<'/api/media/[kind]/[id]'>) {
  const { kind, id } = await ctx.params
  if (!KINDS.includes(kind as MediaKind)) return new Response('Not found', { status: 404 })
  const path = await authorizeMedia(kind as MediaKind, id)
  if (!path) return new Response('Not found', { status: 404 })
  const obj = await downloadObject(path)
  if (!obj) return new Response('Not found', { status: 404 })
  return new Response(obj.body, {
    headers: {
      'Content-Type': obj.type,
      'Cache-Control': 'private, no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': 'inline',
      'Cross-Origin-Resource-Policy': 'same-origin',
    },
  })
}
