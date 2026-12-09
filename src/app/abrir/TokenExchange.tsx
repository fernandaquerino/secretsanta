'use client'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Logo } from '@/components/brand/Logo'
import { GiftBox } from '@/components/brand/Illustrations'
import { Lights } from '@/components/brand/Lights'
import { Bokeh } from '@/components/brand/Decor'

export function TokenExchange() {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    const token = decodeURIComponent(window.location.hash.slice(1))
    // tira o token da barra de endereço/histórico o quanto antes
    window.history.replaceState(null, '', '/abrir')
    if (!token || token === 'invalido') {
      void Promise.resolve().then(() =>
        setError('Esse link está incompleto. Abra de novo pela mensagem do WhatsApp (sem cortar nenhum pedaço).'),
      )
      return
    }
    fetch('/api/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
      credentials: 'same-origin',
      cache: 'no-store',
    })
      .then(async (r) => {
        const data = (await r.json().catch(() => ({}))) as { ok?: boolean; error?: string }
        if (r.ok && data.ok) router.replace('/eu')
        else setError(data.error ?? 'Esse link não funcionou.')
      })
      .catch(() => setError('Sem internet? Tenta abrir o link de novo.'))
  }, [router])

  return (
    <main className="bokeh relative flex min-h-dvh overflow-hidden flex-col items-center justify-center px-6 text-center text-creme">
      <Bokeh />
      <Lights className="absolute inset-x-0 top-0" />
      <Logo size="lg" />
      {error ? (
        <div className="card mt-10 max-w-md p-6 text-tinta">
          <p className="font-display text-3xl text-natal">Ih, deu ruim!</p>
          <p className="mt-3 text-lg">{error}</p>
          <Link href="/" className="btn btn-red mt-6 w-full">
            Voltar
          </Link>
        </div>
      ) : (
        <div className="mt-10 flex flex-col items-center" role="status" aria-live="polite">
          <GiftBox className="h-40 w-40 animate-wiggle" />
          <p className="gold-script mt-6 text-5xl">Abrindo a porta da farofa…</p>
          <p className="mt-2 font-round text-lg text-dourado">Segura aí, Querino!</p>
        </div>
      )}
    </main>
  )
}
