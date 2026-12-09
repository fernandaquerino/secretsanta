import { notFound } from 'next/navigation'
import { db } from '@/lib/supabase/admin'
import { requireParticipantPage } from '@/lib/server/session'
import { must } from '@/lib/server/errors'
import { toFamilyPhoto } from '@/lib/server/mappers'
import { mediaUrl } from '@/lib/server/access'
import { Polaroid } from '@/components/brand/Polaroid'

export const metadata = { title: 'Arquivo de Vergonha da Família' }

export default async function ShamePage() {
  const { event } = await requireParticipantPage()
  if (!event.features.gallery) notFound()
  const photos = must(await db().from('family_photos').select('*').eq('event_id', event.id).eq('kind', 'shame').order('year', { ascending: false, nullsFirst: false }).order('sort_order')).map(toFamilyPhoto)
  return (
    <div className="pt-6">
      <header className="text-center">
        <p className="sticker bg-natal text-creme">🔒 Confidencial. Tipo, muito.</p>
        <h1 className="mt-3 font-display text-5xl text-natal">Arquivo de Vergonha da Família</h1>
        <p className="mt-2 font-round text-xl font-semibold">Natais passados que a internet nunca vai ver. Só a família. Pra sempre.</p>
      </header>
      {photos.length === 0 ? (
        <p className="card mt-8 p-6 text-center text-lg">O arquivo ainda está vazio. A organização está “selecionando” as piores.</p>
      ) : (
        <ul className="mt-10 grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3">
          {photos.map((p, i) => (
            <li key={p.id}>
              <Polaroid
                src={mediaUrl('family', p.id)}
                alt={p.caption ?? `Foto de Natal ${p.year ?? ''}`}
                caption={[p.caption, p.year].filter(Boolean).join(' · ')}
                sticker={p.sticker}
                rotate={[-4, 3, -2, 5, -3, 2][i % 6]}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
