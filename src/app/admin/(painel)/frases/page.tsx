import { getAdminEvent } from '@/lib/server/admin-auth'
import { eventMessages } from '@/lib/server/participant-data'
import { NoEvent } from '@/components/admin/NoEvent'
import { MessagesEditor } from '@/components/admin/MessagesEditor'
import { DEFAULT_PHRASES } from '@/lib/phrases'

export const metadata = { title: 'Frases engraçadas' }

export default async function PhrasesPage() {
  const event = await getAdminEvent()
  if (!event) return <NoEvent />
  const messages = await eventMessages(event.id)
  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-4xl text-natal">😂 Frases engraçadas</h1>
        <p className="text-lg">Adicione as piadas internas da família. Elas entram no sorteio junto com as frases padrão.</p>
      </header>
      <MessagesEditor messages={messages} defaults={DEFAULT_PHRASES} />
    </div>
  )
}
