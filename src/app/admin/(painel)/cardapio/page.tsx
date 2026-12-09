import { getAdminEvent } from '@/lib/server/admin-auth'
import { menuForEvent, participantsBasic } from '@/lib/server/participant-data'
import { NoEvent } from '@/components/admin/NoEvent'
import { MenuAdmin } from '@/components/admin/MenuAdmin'

export const metadata = { title: 'Cardápio' }

export default async function MenuAdminPage() {
  const event = await getAdminEvent()
  if (!event) return <NoEvent />
  const [items, people] = await Promise.all([menuForEvent(event.id), participantsBasic(event.id)])
  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-4xl text-natal">🍗 O Que Interessa de Verdade</h1>
        <p className="text-lg">
          {event.features.menu ? 'Cardápio ligado: os participantes também podem dizer o que vão levar.' : 'O cardápio está DESLIGADO para os participantes (ligue em Evento → Recursos).'}
        </p>
      </header>
      <MenuAdmin items={items} people={people} />
    </div>
  )
}
