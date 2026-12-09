import Link from 'next/link'
import { getAdminEvent } from '@/lib/server/admin-auth'
import { listCategories, listParticipants } from '@/lib/server/admin-data'
import { mediaUrl } from '@/lib/server/access'
import { uploadCaricature } from '@/app/admin/actions/participants'
import { NoEvent } from '@/components/admin/NoEvent'
import { ParticipantForm } from '@/components/admin/ParticipantForm'
import { ArtUploader } from '@/components/admin/ArtUploader'

export const metadata = { title: 'Os Envolvidos' }

export default async function ParticipantsPage() {
  const event = await getAdminEvent()
  if (!event) return <NoEvent />
  const [people, cats] = await Promise.all([listParticipants(event.id), listCategories(event.id)])
  const catName = new Map(cats.map((c) => [c.id, c.name]))
  const missing = people.filter((p) => !p.caricaturePath).length
  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-display text-4xl text-natal">👨‍👩‍👧‍👦 Os Envolvidos</h1>
        <p className="text-lg">
          {people.length} pessoas cadastradas.{' '}
          {missing ? <strong className="text-natal">{missing} ainda sem caricatura — toque no quadrinho para enviar.</strong> : people.length ? 'Todo mundo com caricatura! 🎉' : null}
        </p>
      </header>

      <details className="card p-5" open={people.length === 0}>
        <summary className="cursor-pointer font-display text-2xl">➕ Cadastrar novo envolvido</summary>
        <ParticipantForm categories={cats.map((c) => ({ id: c.id, name: c.name, locked: !!c.drawId }))} />
      </details>

      {people.length ? (
        <ul className="grid gap-4 md:grid-cols-2">
          {people.map((p) => (
            <li key={p.id} className="card flex gap-4 p-4">
              <ArtUploader
                compact
                field="caricature"
                label={`Caricatura de ${p.nickname || p.name}`}
                currentUrl={p.caricaturePath ? mediaUrl('caricature', p.id, p.updatedAt) : null}
                upload={uploadCaricature.bind(null, p.id)}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate font-round text-xl font-bold">
                  {p.name} {p.nickname ? <span className="font-normal text-tinta/70">“{p.nickname}”</span> : null}
                </p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {p.categoryIds.length ? (
                    p.categoryIds.map((c) => (
                      <span key={c} className="rounded-full border-2 border-tinta bg-dourado/60 px-2 text-sm font-semibold">
                        {catName.get(c)}
                      </span>
                    ))
                  ) : (
                    <span className="text-sm font-semibold text-natal">Sem modalidade!</span>
                  )}
                </div>
                <ul className="mt-2 grid grid-cols-2 gap-x-3 text-sm font-semibold">
                  <li>{p.caricaturePath ? '🖼️ Com caricatura' : '⚠️ Sem caricatura'}</li>
                  <li>{p.hasLink ? '🔗 Link ativo' : '⛔ Sem link'}</li>
                  <li>{p.invitation.status === 'sent' ? '✅ Convite enviado' : '📭 Convite pendente'}</li>
                  <li>{p.assignedCount ? `🎁 Abriu ${p.revealedCount}/${p.assignedCount}` : '🎁 Sem sorteio'}</li>
                  <li>{p.wishlistCount ? `📝 ${p.wishlistCount} pedidos` : '📝 Lista vazia'}</li>
                  <li>{p.attendance === 'yes' ? '🙋 Vai' : p.attendance === 'no' ? '😢 Não vai' : p.attendance === 'maybe' ? '🤔 Talvez' : '❔ Sem resposta'}</li>
                </ul>
              </div>
              <Link href={`/admin/envolvidos/${p.id}`} className="btn btn-sm btn-gold self-start" aria-label={`Editar ${p.name}`}>
                ✏️
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
