import Link from 'next/link'
import { getAdminEvent } from '@/lib/server/admin-auth'
import { listCategories } from '@/lib/server/admin-data'
import { valueRange } from '@/lib/dates'
import { NoEvent } from '@/components/admin/NoEvent'
import { CategoryForm } from '@/components/admin/CategoryForm'
import { CATEGORY_STYLE, KIND_LABEL } from '@/components/participant/categoryStyle'

export const metadata = { title: 'Sorteios' }

export default async function CategoriesPage() {
  const event = await getAdminEvent()
  if (!event) return <NoEvent />
  const cats = await listCategories(event.id)
  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-display text-4xl text-natal">🎁 Modalidades de sorteio</h1>
        <p className="text-lg">Cada modalidade tem seus participantes, regras, valores e restrições. Os sorteios são independentes.</p>
      </header>
      {cats.length ? (
        <ul className="grid gap-4 md:grid-cols-2">
          {cats.map((c) => (
            <li key={c.id}>
              <Link href={`/admin/modalidades/${c.id}`} className="card block overflow-hidden transition hover:-translate-y-0.5">
                <div className={`${CATEGORY_STYLE[c.color].paper} ${CATEGORY_STYLE[c.color].text} border-b-[3px] border-tinta px-4 py-3`}>
                  <p className="font-display text-3xl">
                    {KIND_LABEL[c.kind].emoji} {c.name}
                  </p>
                </div>
                <div className="space-y-1 p-4 text-lg">
                  <p>👥 {c.members} participantes · 🚫 {c.restrictions} restrições</p>
                  <p>💸 {valueRange(c.minValue, c.maxValue) ?? 'Valor livre'}</p>
                  <p className="font-round font-bold">
                    {c.drawId ? `🔒 Sorteado (v${c.drawVersion}) · ${c.revealed}/${c.members} abriram` : '⏳ Aguardando sorteio'}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      <details className="card p-5" open={cats.length === 0}>
        <summary className="cursor-pointer font-display text-2xl">➕ Nova modalidade</summary>
        <CategoryForm />
      </details>
    </div>
  )
}
