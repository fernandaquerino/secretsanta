import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getAdminEvent } from '@/lib/server/admin-auth'
import { listCategories, listParticipants } from '@/lib/server/admin-data'
import { mediaUrl } from '@/lib/server/access'
import { NoEvent } from '@/components/admin/NoEvent'
import { ParticipantForm } from '@/components/admin/ParticipantForm'
import { ArtUploader } from '@/components/admin/ArtUploader'
import { removeCaricature, uploadCaricature } from '@/app/admin/actions/participants'
import { LinkTools } from '@/components/admin/LinkTools'
import { DeleteParticipant } from '@/components/admin/DeleteParticipant'

export const metadata = { title: 'Editar envolvido' }

export default async function EditParticipant({ params }: PageProps<'/admin/envolvidos/[id]'>) {
  const { id } = await params
  const event = await getAdminEvent()
  if (!event) return <NoEvent />
  const [people, cats] = await Promise.all([listParticipants(event.id), listCategories(event.id)])
  const p = people.find((x) => x.id === id)
  if (!p) notFound()
  return (
    <div className="space-y-8">
      <Link href="/admin/envolvidos" className="font-round font-semibold underline">
        ← Voltar para Os Envolvidos
      </Link>
      <h1 className="font-display text-4xl text-natal">
        {p.name} {p.nickname ? <span className="text-tinta/60">“{p.nickname}”</span> : null}
      </h1>

      <section className="card p-5">
        <h2 className="font-display text-2xl">📇 Dados</h2>
        <ParticipantForm
          initial={{ id: p.id, name: p.name, nickname: p.nickname, phone: p.phone, categoryIds: p.categoryIds }}
          categories={cats.map((c) => ({ id: c.id, name: c.name, locked: !!c.drawId }))}
        />
      </section>

      <section className="card p-5">
        <h2 className="font-display text-2xl">🎅 Caricatura natalina</h2>
        <p className="mb-4 text-lg">
          A arte pronta de {p.nickname || p.name}. Aparece na página dela(e) e na revelação de quem a(o) tirar — e só depois do clique em “Abrir”.
        </p>
        <ArtUploader
          field="caricature"
          label="Caricatura"
          currentUrl={p.caricaturePath ? mediaUrl('caricature', p.id, p.updatedAt) : null}
          upload={uploadCaricature.bind(null, p.id)}
          remove={removeCaricature.bind(null, p.id)}
        />
      </section>

      <section className="card p-5">
        <h2 className="font-display text-2xl">🔗 Link individual</h2>
        <p className="text-lg">
          O link funciona como senha. Se vazou (ou a pessoa trocou de celular e ficou desconfiada), gere um novo — o antigo para de funcionar na hora.
        </p>
        <LinkTools participantId={p.id} name={p.nickname || p.name} hasLink={p.hasLink} lastUsed={p.linkLastUsedAt} />
      </section>

      <section className="card border-natal p-5">
        <h2 className="font-display text-2xl text-natal">⚠️ Zona de perigo</h2>
        <DeleteParticipant participantId={p.id} name={p.name} locked={p.assignedCount > 0} />
      </section>
    </div>
  )
}
