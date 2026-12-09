'use client'
import { useState, useTransition } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Logo } from '@/components/brand/Logo'
import { logoutAction } from '@/app/admin/actions/auth'
import { switchEdition } from '@/app/admin/actions/event'
import type { EventFeatures } from '@/lib/types'

const LINKS: Array<{ href: string; label: string; feature?: keyof EventFeatures }> = [
  { href: '/admin', label: '📊 Painel' },
  { href: '/admin/envolvidos', label: '👨‍👩‍👧‍👦 Os Envolvidos' },
  { href: '/admin/modalidades', label: '🎁 Sorteios' },
  { href: '/admin/gifs', label: '🎬 GIFs' },
  { href: '/admin/convites', label: '📲 Convites' },
  { href: '/admin/evento', label: '⚙️ Evento' },
  { href: '/admin/frases', label: '😂 Frases' },
  { href: '/admin/cardapio', label: '🍗 Cardápio', feature: 'menu' },
  { href: '/admin/vergonha', label: '📸 Fotos', },
  { href: '/admin/edicoes', label: '🗓️ Edições' },
]

export function AdminNav({
  email,
  current,
  events,
  features,
}: {
  email: string
  current: { id: string; label: string; active: boolean } | null
  events: Array<{ id: string; label: string; active: boolean }>
  features: EventFeatures | null
}) {
  const [open, setOpen] = useState(false)
  const path = usePathname()
  const router = useRouter()
  const [pending, start] = useTransition()

  return (
    <header className="wrap-paper-pine sticky top-0 z-40 border-b-4 border-tinta text-creme">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2">
        <Link href="/admin" className="flex items-center gap-3">
          <Logo size="sm" />
          <span className="hidden font-round text-sm font-bold uppercase leading-tight text-dourado sm:block">
            Central de Comando
            <br />
            da Farofa
          </span>
        </Link>
        <div className="flex items-center gap-2">
          {events.length > 1 && current ? (
            <label className="hidden md:block">
              <span className="sr-only">Edição gerenciada</span>
              <select
                className="field !min-h-11 !py-1 text-base"
                value={current.id}
                disabled={pending}
                onChange={(e) => start(async () => { await switchEdition(e.target.value); router.refresh() })}
              >
                {events.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.label}
                    {e.active ? ' (ativa)' : ''}
                  </option>
                ))}
              </select>
            </label>
          ) : current ? (
            <span className="sticker hidden bg-dourado text-sm text-tinta md:inline-block">{current.label}</span>
          ) : null}
          <button type="button" className="btn btn-sm btn-gold lg:hidden" aria-expanded={open} aria-controls="admin-links" onClick={() => setOpen((v) => !v)}>
            ☰ Menu
          </button>
        </div>
      </div>
      <nav
        id="admin-links"
        aria-label="Seções do painel"
        className={`${open ? 'flex' : 'hidden'} mx-auto max-w-6xl flex-col gap-1 px-4 pb-3 lg:flex lg:flex-row lg:flex-wrap lg:gap-2`}
        onClick={() => setOpen(false)}
      >
        {LINKS.filter((l) => !l.feature || features?.[l.feature] !== false).map((l) => {
          const active = l.href === '/admin' ? path === '/admin' : path.startsWith(l.href)
          return (
            <Link
              key={l.href}
              href={l.href}
              aria-current={active ? 'page' : undefined}
              className={`rounded-xl border-2 px-3 py-2 font-round font-semibold ${active ? 'border-tinta bg-creme text-tinta shadow-[2px_2px_0_0_#2A1A14]' : 'border-transparent hover:border-creme/40'}`}
            >
              {l.label}
            </Link>
          )
        })}
        <form action={logoutAction} className="lg:ml-auto">
          <button type="submit" className="w-full rounded-xl px-3 py-2 text-left font-round font-semibold text-dourado hover:bg-white/10" title={email}>
            🚪 Sair
          </button>
        </form>
      </nav>
    </header>
  )
}
