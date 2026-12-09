import { requireAdminPage, getAdminEvent } from '@/lib/server/admin-auth'
import { listEvents } from '@/lib/server/admin-data'
import { ToastProvider } from '@/components/ui/Toast'
import { ConfirmProvider } from '@/components/ui/ConfirmDialog'
import { AdminNav } from '@/components/admin/AdminNav'
import { Footer } from '@/components/brand/Footer'

export const dynamic = 'force-dynamic'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdminPage()
  const [event, events] = await Promise.all([getAdminEvent(), listEvents()])
  return (
    <ToastProvider>
      <ConfirmProvider>
        <div className="flex min-h-dvh flex-col">
          <a href="#painel" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-xl focus:bg-dourado focus:p-3">
            Pular para o conteúdo
          </a>
          <AdminNav
            email={admin.email}
            current={event ? { id: event.id, label: `${event.name} ${event.edition}`, active: event.isActive } : null}
            events={events.map((e) => ({ id: e.id, label: `${e.name} ${e.edition}`, active: e.isActive }))}
            features={event?.features ?? null}
          />
          <main id="painel" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
            {children}
          </main>
          <Footer />
        </div>
      </ConfirmProvider>
    </ToastProvider>
  )
}
