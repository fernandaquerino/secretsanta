import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { z } from 'zod'
import { PARTICIPANT_COOKIE, PARTICIPANT_COOKIE_MAX_AGE, resolveToken } from '@/lib/server/session'
import { rateLimit } from '@/lib/server/rate-limit'
import { AppError } from '@/lib/server/errors'

const body = z.object({ token: z.string().max(100) })

/**
 * Troca o token do link por um cookie httpOnly. O token nunca é
 * processado num GET (pré-visualizadores de link do WhatsApp não "gastam" nada).
 */
export async function POST(req: Request) {
  try {
    await rateLimit('session')
    const parsed = body.safeParse(await req.json().catch(() => null))
    if (!parsed.success) return NextResponse.json({ ok: false, error: 'Link inválido.' }, { status: 400 })
    const session = await resolveToken(parsed.data.token)
    if (!session) {
      return NextResponse.json(
        { ok: false, error: 'Esse link não vale mais (ou nunca valeu 👀). Peça um novo pra organização.' },
        { status: 401 },
      )
    }
    const store = await cookies()
    store.set(PARTICIPANT_COOKIE, parsed.data.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: PARTICIPANT_COOKIE_MAX_AGE,
    })
    return NextResponse.json({ ok: true, name: session.participant.nickname || session.participant.name })
  } catch (e) {
    if (e instanceof AppError) return NextResponse.json({ ok: false, error: e.userMessage }, { status: e.status })
    console.error('[querinoel] erro ao abrir sessão', e)
    return NextResponse.json({ ok: false, error: 'Deu ruim. Tenta de novo?' }, { status: 500 })
  }
}

/** "Sair deste aparelho" — útil quando a família divide o mesmo celular. */
export async function DELETE() {
  const store = await cookies()
  store.delete(PARTICIPANT_COOKIE)
  return NextResponse.json({ ok: true })
}
