import { getAdminEvent } from '@/lib/server/admin-auth'
import { listParticipants } from '@/lib/server/admin-data'
import { mediaUrl } from '@/lib/server/access'
import { formatDateLong } from '@/lib/dates'
import { NoEvent } from '@/components/admin/NoEvent'
import { GifFactory } from '@/components/admin/GifFactory'

export const metadata = { title: 'Fábrica de GIFs' }

export default async function GifsPage() {
  const event = await getAdminEvent()
  if (!event) return <NoEvent />
  const people = await listParticipants(event.id)
  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-4xl text-natal">🎬 Fábrica de GIFs</h1>
        <p className="text-lg">
          GIFs de convite com a caricatura de cada pessoa, gerados no seu navegador (sem IA, sem serviço pago) e guardados no armazenamento privado.{' '}
          <strong>O convite nunca mostra nada do sorteio</strong> — só a própria caricatura e o próprio nome.
        </p>
      </header>
      <GifFactory
        brand={`${event.name} ${event.edition}`}
        edition={event.edition}
        defaults={event.gifSettings}
        shareTexts={{ edition: event.edition, dateLabel: formatDateLong(event.eventDate), inviteTemplate: event.inviteMessage, reminderTemplate: event.reminderMessage }}
        people={people.map((p) => ({
          id: p.id,
          name: p.name,
          nickname: p.nickname,
          phone: p.phone,
          hasLink: p.hasLink,
          caricatureUrl: p.caricaturePath ? mediaUrl('caricature', p.id, p.updatedAt) : null,
          gifHeadline: p.gifHeadline,
          gifKicker: p.gifKicker,
          gif: p.gif ? { url: mediaUrl('gif', p.gif.id, p.gif.createdAt), hash: p.gif.hash, createdAt: p.gif.createdAt, bytes: p.gif.bytes } : null,
        }))}
      />
    </div>
  )
}
