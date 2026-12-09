import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireParticipantPage } from '@/lib/server/session'
import { eventMessages, myCategories } from '@/lib/server/participant-data'
import { myAssignmentStatuses } from '@/lib/server/assignments'
import { phrasePool } from '@/lib/phrases'
import { RevealExperience } from '@/components/participant/RevealExperience'
import { CATEGORY_STYLE } from '@/components/participant/categoryStyle'

export const metadata = { title: 'Revelação' }

/**
 * IMPORTANTE: esta página NÃO carrega o resultado. O HTML inicial só sabe
 * se existe sorteio e se já foi aberto. O nome chega via ação de servidor
 * depois do clique explícito em "Abrir".
 */
export default async function RevealPage({ params }: PageProps<'/eu/revelar/[categoryId]'>) {
  const { categoryId } = await params
  const { participant, event } = await requireParticipantPage()
  const categories = await myCategories(participant.id)
  const category = categories.find((c) => c.id === categoryId)
  if (!category) notFound()
  const status = (await myAssignmentStatuses(participant.id)).get(category.id)
  const messages = await eventMessages(event.id)
  const style = CATEGORY_STYLE[category.color]

  if (!status?.drawn) {
    return (
      <div className="card mt-8 p-6 text-center">
        <h1 className="font-display text-4xl text-natal">Calma, apressadinho!</h1>
        <p className="mt-3 text-lg">O sorteio de “{category.name}” ainda não aconteceu. Volta mais tarde!</p>
        <Link href="/eu" className="btn btn-red mt-6">
          Voltar
        </Link>
      </div>
    )
  }

  return (
    <RevealExperience
      categoryId={category.id}
      categoryName={category.name}
      alreadyRevealed={status.revealed}
      boxColor={style.box}
      ribbonColor={style.ribbon}
      suspense={phrasePool('suspense', messages)}
      speed={event.animationSettings.revealSpeed}
      soundsAllowed={event.features.sounds}
      confettiAllowed={event.features.confetti}
      brand={`${event.name} ${event.edition}`}
      edition={event.edition}
    />
  )
}
