import { notFound } from 'next/navigation'
import { ToastProvider } from '@/components/ui/Toast'
import { ConfirmProvider } from '@/components/ui/ConfirmDialog'
import { RevealPreview } from './RevealPreview'

export const metadata = { title: 'Revelação (dev)' }

/** Ferramenta de desenvolvimento com dados fictícios: só existe fora de produção. */
export default function DevReveal() {
  if (process.env.NODE_ENV === 'production') notFound()
  return (
    <ToastProvider>
      <ConfirmProvider>
        <main className="mx-auto max-w-3xl px-4">
          <RevealPreview />
        </main>
      </ConfirmProvider>
    </ToastProvider>
  )
}
