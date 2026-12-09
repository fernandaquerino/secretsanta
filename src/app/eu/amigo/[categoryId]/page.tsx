import Link from 'next/link'
import { notFound } from 'next/navigation'
import { db } from '@/lib/supabase/admin'
import { requireParticipantPage } from '@/lib/server/session'
import { myRevealedReceivers } from '@/lib/server/assignments'
import { eventMessages, myCategories } from '@/lib/server/participant-data'
import { mediaUrl } from '@/lib/server/access'
import { must } from '@/lib/server/errors'
import { toParticipant, toWishlistItem } from '@/lib/server/mappers'
import { phrasePool, pick } from '@/lib/phrases'
import { formatMoney, valueRange } from '@/lib/dates'
import { Caricature } from '@/components/brand/Caricature'

export const metadata = { title: 'Presentes do meu amigo secreto' }

/**
 * Só aparece DEPOIS da revelação explícita. Mostra a lista de quem EU tirei.
 * Nunca revela quem tirou o participante.
 */
export default async function FriendWishlistPage({ params }: PageProps<'/eu/amigo/[categoryId]'>) {
  const { categoryId } = await params
  const { participant, event } = await requireParticipantPage()
  const category = (await myCategories(participant.id)).find((c) => c.id === categoryId)
  if (!category) notFound()
  const link = (await myRevealedReceivers(participant.id)).find((r) => r.categoryId === categoryId)

  if (!link) {
    return (
      <div className="card mt-8 p-6 text-center">
        <h1 className="font-display text-4xl text-natal">Opa, primeiro abre o presente!</h1>
        <p className="mt-3 text-lg">Você ainda não descobriu quem tirou em “{category.name}”.</p>
        <Link href={`/eu/revelar/${categoryId}`} className="btn btn-red mt-6">
          Descobrir agora 🤫
        </Link>
      </div>
    )
  }

  const [receiverRow, itemRows, messages] = await Promise.all([
    db().from('participants').select('*').eq('id', link.receiverId).eq('event_id', event.id).single(),
    db()
      .from('wishlist_items')
      .select('*')
      .eq('participant_id', link.receiverId)
      .or(`category_id.is.null,category_id.eq.${categoryId}`)
      .order('sort_order')
      .order('created_at'),
    eventMessages(event.id),
  ])
  const receiver = toParticipant(must(receiverRow))
  const items = must(itemRows).map(toWishlistItem)
  const name = receiver.nickname || receiver.name
  const range = valueRange(category.minValue, category.maxValue)

  return (
    <div className="space-y-8 pt-6">
      <header className="flex flex-col items-center gap-6 text-center sm:flex-row sm:text-left">
        <Caricature src={receiver.caricaturePath ? mediaUrl('caricature', receiver.id, receiver.updatedAt) : null} name={name} size="md" rotate={-3} pop />
        <div>
          <p className="sticker bg-dourado">🎁 {category.name}</p>
          <h1 className="mt-2 font-display text-4xl text-natal sm:text-5xl">
            As exigências de <span className="apron-script whitespace-nowrap">{name}</span>
          </h1>
          {range ? <p className="mt-2 font-round text-lg font-bold">Faixa de valor: {range}</p> : null}
          <p className="mt-1 text-base text-tinta/70">A lista atualiza sozinha sempre que {name} mexer nela.</p>
        </div>
      </header>

      {items.length === 0 ? (
        <div className="card p-8 text-center">
          <p className="text-5xl" aria-hidden>
            🤷
          </p>
          <p className="mt-3 font-display text-3xl">{pick(phrasePool('empty_wishlist', messages))}</p>
        </div>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2">
          {items.map((it, i) => (
            <li key={it.id} className={`card flex flex-col overflow-hidden ${i % 2 ? 'rotate-[0.6deg]' : '-rotate-[0.6deg]'}`}>
              {it.hasPhoto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={mediaUrl('wishlist', it.id, it.updatedAt)} alt={`Foto de ${it.name}`} className="aspect-[4/3] w-full border-b-[3px] border-tinta bg-white object-contain" loading="lazy" />
              ) : null}
              <div className="flex flex-1 flex-col p-4">
                <h2 className="font-round text-2xl font-bold">{it.name}</h2>
                <dl className="mt-2 flex flex-wrap gap-2">
                  {it.approxPrice !== null ? <Tag label="Valor" value={`~${formatMoney(it.approxPrice)}`} /> : null}
                  {it.size ? <Tag label="Tamanho" value={it.size} /> : null}
                  {it.color ? <Tag label="Cor" value={it.color} /> : null}
                </dl>
                {it.notes ? <p className="mt-3 rounded-xl bg-creme p-3 text-lg">“{it.notes}”</p> : null}
                {it.url ? (
                  <a href={it.url} target="_blank" rel="noopener noreferrer nofollow" referrerPolicy="no-referrer" className="btn btn-green mt-4 w-full">
                    🛒 Ver onde comprar
                  </a>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      {receiver.dontWant ? (
        <section className="card border-natal bg-white p-5">
          <h2 className="font-display text-2xl text-natal">🚫 Por favor, NÃO dê:</h2>
          <p className="mt-2 whitespace-pre-line text-lg">{receiver.dontWant}</p>
        </section>
      ) : null}

      <Link href="/eu" className="btn btn-pine w-full">
        🏠 Voltar pro início
      </Link>
    </div>
  )
}

function Tag({ label, value }: { label: string; value: string }) {
  return (
    <div className="sticker bg-creme text-base">
      <dt className="sr-only">{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}
