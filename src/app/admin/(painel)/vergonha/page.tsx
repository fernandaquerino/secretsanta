import { db } from '@/lib/supabase/admin'
import { getAdminEvent } from '@/lib/server/admin-auth'
import { must } from '@/lib/server/errors'
import { toFamilyPhoto } from '@/lib/server/mappers'
import { mediaUrl } from '@/lib/server/access'
import { NoEvent } from '@/components/admin/NoEvent'
import { PhotoUploader } from '@/components/admin/PhotoUploader'
import { FamilyPhotoList } from '@/components/admin/FamilyPhotoList'

export const metadata = { title: 'Fotos da família' }

export default async function PhotosAdminPage() {
  const event = await getAdminEvent()
  if (!event) return <NoEvent />
  const photos = must(await db().from('family_photos').select('*').eq('event_id', event.id).order('created_at', { ascending: false })).map(toFamilyPhoto)
  const withUrl = photos.map((p) => ({ ...p, url: mediaUrl('family', p.id) }))
  return (
    <div className="space-y-8">
      <h1 className="font-display text-4xl text-natal">📸 Fotos da família</h1>
      <section className="card p-5">
        <h2 className="font-display text-2xl">🗂️ Arquivo de Vergonha da Família</h2>
        <p className="text-lg">
          Mural de Polaroids dos Natais passados. Privado: só quem tem link vê. {event.features.gallery ? '' : '(Desligado para participantes — ligue em Evento.)'}
        </p>
        <PhotoUploader kind="shame" />
        <FamilyPhotoList photos={withUrl.filter((p) => p.kind === 'shame')} />
      </section>
      <section className="card p-5">
        <h2 className="font-display text-2xl">🖼️ Fotografias adicionais (página inicial)</h2>
        <p className="text-lg">Aparecem num carrossel na home de cada participante.</p>
        <PhotoUploader kind="extra" />
        <FamilyPhotoList photos={withUrl.filter((p) => p.kind === 'extra')} />
      </section>
    </div>
  )
}
