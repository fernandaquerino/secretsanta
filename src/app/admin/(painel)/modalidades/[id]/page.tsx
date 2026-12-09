import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getAdminEvent } from '@/lib/server/admin-auth'
import { categoryDetail } from '@/lib/server/admin-data'
import { NoEvent } from '@/components/admin/NoEvent'
import { CategoryForm } from '@/components/admin/CategoryForm'
import { MembersEditor } from '@/components/admin/MembersEditor'
import { RestrictionsEditor } from '@/components/admin/RestrictionsEditor'
import { DrawPanel } from '@/components/admin/DrawPanel'

export const metadata = { title: 'Modalidade' }

export default async function CategoryPage({ params }: PageProps<'/admin/modalidades/[id]'>) {
  const { id } = await params
  const event = await getAdminEvent()
  if (!event) return <NoEvent />
  const d = await categoryDetail(event.id, id)
  if (!d) notFound()
  const locked = !!d.category.drawId
  const anyDrawn = d.allCategories.some((c) => c.drawId)
  return (
    <div className="space-y-8">
      <Link href="/admin/modalidades" className="font-round font-semibold underline">
        ← Voltar para Sorteios
      </Link>
      <h1 className="font-display text-4xl text-natal">🎁 {d.category.name}</h1>

      <DrawPanel
        categoryId={d.category.id}
        name={d.category.name}
        drawId={d.category.drawId}
        version={d.category.drawVersion}
        drawnAt={d.category.drawnAt}
        members={d.category.members}
        revealed={d.category.revealed}
        forbidRepeat={event.forbidRepeatAcrossCategories}
      />

      <section className="card p-5">
        <h2 className="font-display text-2xl">👥 Quem participa {locked ? '🔒' : ''}</h2>
        <MembersEditor categoryId={d.category.id} people={d.people} memberIds={d.memberIds} locked={locked} />
      </section>

      <section className="card p-5">
        <h2 className="font-display text-2xl">🚫 Evitando Treta {locked ? '🔒' : ''}</h2>
        <p className="text-lg">Configure quem não pode tirar quem. Restrições “em todas as modalidades” valem para o evento inteiro.</p>
        <RestrictionsEditor
          categoryId={d.category.id}
          people={d.people.filter((p) => d.memberIds.includes(p.id))}
          allPeople={d.people}
          restrictions={d.restrictions}
          locked={locked}
          globalLocked={anyDrawn}
        />
      </section>

      <section className="card p-5">
        <h2 className="font-display text-2xl">⚙️ Configurações</h2>
        <CategoryForm category={d.category} locked={locked} />
      </section>
    </div>
  )
}
