import { notFound } from 'next/navigation'
import { requireParticipantPage } from '@/lib/server/session'
import { eventMessages, menuForEvent, participantsBasic } from '@/lib/server/participant-data'
import { phrasePool, pick } from '@/lib/phrases'
import { MenuBoard } from '@/components/participant/MenuBoard'
import { Turkey, Panettone } from '@/components/brand/Illustrations'

export const metadata = { title: 'O Que Interessa de Verdade' }

export default async function MenuPage() {
  const { participant, event } = await requireParticipantPage()
  if (!event.features.menu) notFound()
  const [items, people, messages] = await Promise.all([menuForEvent(event.id), participantsBasic(event.id), eventMessages(event.id)])
  const names = Object.fromEntries(people.map((p) => [p.id, p.nickname || p.name]))
  return (
    <div className="space-y-6 pt-6">
      <header className="relative text-center">
        <Turkey className="absolute -top-2 left-0 h-16 w-20 -rotate-12" />
        <Panettone className="absolute -top-2 right-0 h-16 w-16 rotate-12" />
        <h1 className="font-display text-5xl text-natal">O Que Interessa de Verdade</h1>
        <p className="mt-2 font-round text-xl font-semibold">{pick(phrasePool('menu', messages))}</p>
      </header>
      <MenuBoard
        items={items.map((i) => ({
          ...i,
          who: i.responsibleParticipantId ? names[i.responsibleParticipantId] ?? null : i.responsibleName,
          mine: i.createdByParticipantId === participant.id,
        }))}
      />
    </div>
  )
}
