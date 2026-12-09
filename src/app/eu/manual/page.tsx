import { db } from '@/lib/supabase/admin'
import { requireParticipantPage } from '@/lib/server/session'
import { eventTargetIso, myCategories } from '@/lib/server/participant-data'
import { formatDateLong, valueRange } from '@/lib/dates'
import { Countdown } from '@/components/brand/Countdown'
import { AttendanceForm } from '@/components/participant/AttendanceForm'
import { KIND_LABEL } from '@/components/participant/categoryStyle'

export const metadata = { title: 'Manual da Farofa' }

export default async function ManualPage() {
  const { participant, event } = await requireParticipantPage()
  const [categories, att] = await Promise.all([
    myCategories(participant.id),
    db().from('event_attendance').select('status, companions, note').eq('participant_id', participant.id).maybeSingle(),
  ])
  return (
    <div className="space-y-8 pt-6">
      <header className="text-center">
        <p className="sticker bg-dourado">📖 Leitura obrigatória (mas rapidinha)</p>
        <h1 className="mt-3 font-display text-5xl text-natal">Manual da Farofa</h1>
        <p className="mt-2 font-round text-xl font-semibold">{event.mainSlogan}</p>
      </header>

      <section className="card grid gap-4 p-5 sm:grid-cols-2">
        <Info emoji="📅" label="Quando">
          <span className="capitalize">{formatDateLong(event.eventDate)}</span>
          {event.eventTime ? <> às {event.eventTime}</> : null}
        </Info>
        <Info emoji="📍" label="Onde">
          {event.locationName || 'Local a confirmar'}
          {event.address ? <span className="block text-base font-normal">{event.address}</span> : null}
          {event.mapsUrl ? (
            <a href={event.mapsUrl} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-green mt-2">
              🗺️ Abrir no mapa
            </a>
          ) : null}
        </Info>
      </section>

      <section className="text-center">
        <h2 className="mb-3 font-display text-3xl">Contagem regressiva</h2>
        <Countdown target={eventTargetIso(event)} />
      </section>

      <section className="card p-5" aria-labelledby="presenca">
        <h2 id="presenca" className="font-display text-3xl text-natal">Vai ou não vai?</h2>
        <AttendanceForm initial={att.data as { status: 'yes' | 'no' | 'maybe'; companions: number; note: string | null } | null} />
      </section>

      {categories.length ? (
        <section aria-labelledby="valores">
          <h2 id="valores" className="font-display text-3xl">💸 Valores dos presentes</h2>
          <ul className="mt-3 grid gap-4 sm:grid-cols-2">
            {categories.map((c) => (
              <li key={c.id} className="card p-4">
                <p className="font-round text-2xl font-bold">
                  {KIND_LABEL[c.kind].emoji} {c.name}
                </p>
                <p className="mt-1 text-lg font-semibold text-alegre">{valueRange(c.minValue, c.maxValue) ?? 'Valor livre (com juízo)'}</p>
                {c.rules ? <p className="mt-2 whitespace-pre-line text-base">{c.rules}</p> : null}
              </li>
            ))}
          </ul>
          {event.giftValueNotes ? <p className="mt-3 whitespace-pre-line text-lg">{event.giftValueNotes}</p> : null}
        </section>
      ) : null}

      {event.rules.length ? (
        <section className="card letter-paper p-5 pl-14" aria-labelledby="regras">
          <h2 id="regras" className="font-display text-3xl text-natal">📜 Regras da casa</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-lg">
            {event.rules.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ol>
        </section>
      ) : null}
    </div>
  )
}

function Info({ emoji, label, children }: { emoji: string; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="text-4xl" aria-hidden>
        {emoji}
      </span>
      <div>
        <p className="font-round text-base font-bold uppercase text-tinta/70">{label}</p>
        <p className="font-round text-xl font-bold">{children}</p>
      </div>
    </div>
  )
}
