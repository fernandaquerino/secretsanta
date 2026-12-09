'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { startMusic, stopMusic, useSoundPref } from '@/lib/client/sfx'
import { useConfirm } from '@/components/ui/ConfirmDialog'

export function ParticipantMenu({
  name,
  soundsAllowed,
  musicAllowed,
  menu,
  gallery,
}: {
  name: string
  soundsAllowed: boolean
  musicAllowed: boolean
  menu: boolean
  gallery: boolean
}) {
  const [open, setOpen] = useState(false)
  const [sound, setSound] = useSoundPref()
  const [music, setMusic] = useState(false)
  const router = useRouter()
  const confirm = useConfirm()

  const logout = async () => {
    const ok = await confirm({
      title: 'Sair deste aparelho?',
      body: <p>Pra entrar de novo, é só tocar no seu link do WhatsApp. Útil quando a família divide o mesmo celular.</p>,
      confirmLabel: 'Sair',
    })
    if (!ok) return
    stopMusic()
    await fetch('/api/session', { method: 'DELETE' })
    router.replace('/')
  }

  return (
    <div className="flex items-center gap-2">
      {soundsAllowed ? (
        <button
          type="button"
          onClick={() => setSound(!sound)}
          className="btn btn-sm btn-cream !min-h-11 !px-3"
          aria-pressed={sound}
          aria-label={sound ? 'Desligar sons' : 'Ligar sons'}
          title={sound ? 'Desligar sons' : 'Ligar sons'}
        >
          <span aria-hidden>{sound ? '🔔' : '🔕'}</span>
        </button>
      ) : null}
      {musicAllowed ? (
        <button
          type="button"
          onClick={() => {
            if (music) stopMusic()
            else startMusic()
            setMusic(!music)
          }}
          className="btn btn-sm btn-cream !min-h-11 !px-3"
          aria-pressed={music}
          aria-label={music ? 'Parar música' : 'Tocar música'}
        >
          <span aria-hidden>{music ? '⏸' : '🎵'}</span>
        </button>
      ) : null}
      <div className="relative">
        <button type="button" className="btn btn-sm btn-gold !min-h-11" aria-expanded={open} aria-controls="menu-participante" onClick={() => setOpen((v) => !v)}>
          <span className="max-w-[7rem] truncate">{name}</span> <span aria-hidden>▾</span>
        </button>
        {open ? (
          <nav id="menu-participante" className="card absolute right-0 top-14 z-50 flex w-64 flex-col gap-1 p-2" onClick={() => setOpen(false)}>
            <MenuLink href="/eu">🏠 Início</MenuLink>
            <MenuLink href="/eu/lista">📝 Minha lista de exigências</MenuLink>
            <MenuLink href="/eu/manual">📖 Manual da Farofa</MenuLink>
            {menu ? <MenuLink href="/eu/cardapio">🍗 Cardápio</MenuLink> : null}
            {gallery ? <MenuLink href="/eu/vergonha">📸 Arquivo de Vergonha</MenuLink> : null}
            <button type="button" onClick={logout} className="rounded-xl px-3 py-3 text-left font-round text-lg font-semibold hover:bg-creme">
              🚪 Sair deste aparelho
            </button>
          </nav>
        ) : null}
      </div>
    </div>
  )
}

function MenuLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="rounded-xl px-3 py-3 font-round text-lg font-semibold hover:bg-creme">
      {children}
    </Link>
  )
}
