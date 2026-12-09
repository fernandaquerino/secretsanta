import { isWellFormedToken } from '@/lib/tokens'

/**
 * Link do WhatsApp: /p/<token>.
 * Não renderiza página (o Next serializaria o parâmetro no HTML). Em vez disso
 * redireciona para /abrir#<token>: o fragmento (#) nunca é enviado ao servidor,
 * não aparece em logs, em Referer nem no HTML. Nada é validado num GET —
 * pré-visualizações de link não abrem sessão.
 */
export async function GET(_req: Request, ctx: RouteContext<'/p/[token]'>) {
  const { token } = await ctx.params
  const target = isWellFormedToken(token) ? `/abrir#${token}` : '/abrir#invalido'
  return new Response(null, {
    status: 303,
    headers: {
      Location: target,
      'Cache-Control': 'private, no-store, max-age=0',
      'Referrer-Policy': 'no-referrer',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  })
}
