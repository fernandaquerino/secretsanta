import Link from 'next/link'
import { requireParticipantPage } from '@/lib/server/session'
import { Footer } from '@/components/brand/Footer'
import { Logo } from '@/components/brand/Logo'
import { ToastProvider } from '@/components/ui/Toast'
import { ConfirmProvider } from '@/components/ui/ConfirmDialog'
import { ParticipantMenu } from '@/components/participant/ParticipantMenu'
import { MotionProvider } from '@/components/ui/Motion'

export const dynamic = 'force-dynamic'

export default async function ParticipantLayout({ children }: { children: React.ReactNode }) {
  const { participant, event } = await requireParticipantPage()
  return (
    <MotionProvider>
    <ToastProvider>
      <ConfirmProvider>
        <div className="relative flex min-h-dvh flex-col">
          <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-xl focus:bg-dourado focus:p-3">
            Pular para o conteúdo
          </a>
          <header className="velvet fur-trim sticky top-0 z-40">
            <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-2">
              <Link href="/eu" aria-label="Início do QUERINOEL" className="shrink-0">
                <Logo size="sm" edition={event.edition} />
              </Link>
              <ParticipantMenu
                name={participant.nickname || participant.name}
                soundsAllowed={event.features.sounds}
                musicAllowed={event.features.music}
                menu={event.features.menu}
                gallery={event.features.gallery}
              />
            </div>
          </header>
          <main id="conteudo" className="relative z-10 mx-auto w-full max-w-3xl flex-1 px-4 pb-8">
            {children}
          </main>
          <Footer />
        </div>
      </ConfirmProvider>
    </ToastProvider>
    </MotionProvider>
  )
}
