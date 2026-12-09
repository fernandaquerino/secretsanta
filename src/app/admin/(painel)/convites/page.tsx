import { getAdminEvent } from '@/lib/server/admin-auth'
import { listParticipants } from '@/lib/server/admin-data'
import { mediaUrl } from '@/lib/server/access'
import { formatDateLong } from '@/lib/dates'
import { NoEvent } from '@/components/admin/NoEvent'
import { InviteCenter } from '@/components/admin/InviteCenter'

export const metadata = { title: 'Central de convites' }

export default async function InvitesPage() {
  const event = await getAdminEvent()
  if (!event) return <NoEvent />
  const people = await listParticipants(event.id)
  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-4xl text-natal">📲 Central de distribuição de convites</h1>
        <p className="text-lg">
          Sem API paga: você abre o WhatsApp, escolhe a pessoa e envia. <strong>Nada é marcado como enviado automaticamente</strong> — você marca quando
          tiver certeza.
        </p>
      </header>
      <InviteCenter
        edition={event.edition}
        dateLabel={formatDateLong(event.eventDate)}
        inviteTemplate={event.inviteMessage}
        reminderTemplate={event.reminderMessage}
        people={people.map((p) => ({
          id: p.id,
          name: p.name,
          nickname: p.nickname,
          phone: p.phone,
          hasLink: p.hasLink,
          caricatureUrl: p.caricaturePath ? mediaUrl('caricature', p.id, p.updatedAt) : null,
          gifUrl: p.gif ? mediaUrl('gif', p.gif.id, p.gif.createdAt) : null,
          status: p.invitation.status,
          sentAt: p.invitation.sentAt,
          reminders: p.invitation.reminderCount,
          wishlistCount: p.wishlistCount,
        }))}
      />
    </div>
  )
}
