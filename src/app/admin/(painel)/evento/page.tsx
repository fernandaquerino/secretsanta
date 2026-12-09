import { getAdminEvent } from '@/lib/server/admin-auth'
import { mediaUrl } from '@/lib/server/access'
import { removeCover, uploadCover } from '@/app/admin/actions/event'
import { NoEvent } from '@/components/admin/NoEvent'
import { EventForm } from '@/components/admin/EventForm'
import { ArtUploader } from '@/components/admin/ArtUploader'

export const metadata = { title: 'Configurações do evento' }

export default async function EventPage() {
  const event = await getAdminEvent()
  if (!event) return <NoEvent />
  return (
    <div className="space-y-8">
      <h1 className="font-display text-4xl text-natal">⚙️ Configurações da farofa</h1>
      <section className="card p-5">
        <h2 className="font-display text-2xl">🖼️ Capa da família</h2>
        <p className="mb-4 text-lg">
          A arte principal que abre a página de todo mundo. Envie a imagem pronta (PNG, JPG ou WEBP). Ela fica guardada no armazenamento privado.
        </p>
        <ArtUploader
          field="photo"
          label="Capa da família"
          aspect="wide"
          currentUrl={event.coverPath ? mediaUrl('cover', event.id, event.updatedAt) : null}
          upload={uploadCover}
          remove={removeCover}
        />
      </section>
      <EventForm event={event} />
    </div>
  )
}
