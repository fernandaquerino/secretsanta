import { listEvents } from '@/lib/server/admin-data'
import { getAdminEvent } from '@/lib/server/admin-auth'
import { formatDateLong } from '@/lib/dates'
import { NewEditionForm } from '@/components/admin/NewEditionForm'
import { EditionActions } from '@/components/admin/EditionActions'

export const metadata = { title: 'Edições' }

export default async function EditionsPage() {
  const [events, current] = await Promise.all([listEvents(), getAdminEvent()])
  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-display text-4xl text-natal">🗓️ Edições do QUERINOEL</h1>
        <p className="text-lg">Uma edição por ano. Reaproveite participantes e modalidades do ano anterior.</p>
      </header>
      <ul className="grid gap-4 md:grid-cols-2">
        {events.map((e) => (
          <li key={e.id} className={`card p-4 ${e.id === current?.id ? 'ring-4 ring-dourado' : ''}`}>
            <p className="font-display text-3xl">
              {e.name} {e.edition}
            </p>
            <p className="capitalize text-lg">{formatDateLong(e.eventDate)}</p>
            <p className="font-round font-bold">{e.isActive ? '🟢 Ativa (participantes veem esta)' : '⚪ Inativa'}{e.id === current?.id ? ' · gerenciando agora' : ''}</p>
            <EditionActions id={e.id} label={`${e.name} ${e.edition}`} active={e.isActive} managing={e.id === current?.id} />
          </li>
        ))}
      </ul>
      <section className="card p-5">
        <h2 className="font-display text-2xl">✨ Nova edição</h2>
        <NewEditionForm events={events.map((e) => ({ id: e.id, label: `${e.name} ${e.edition}` }))} />
      </section>
    </div>
  )
}
