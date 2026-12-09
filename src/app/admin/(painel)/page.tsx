import Link from 'next/link'
import { getAdminEvent } from '@/lib/server/admin-auth'
import { eventStats, listCategories } from '@/lib/server/admin-data'
import { daysUntil, formatDateLong } from '@/lib/dates'
import { NoEvent } from '@/components/admin/NoEvent'
import { SantaFace } from '@/components/brand/Illustrations'

export default async function Dashboard() {
  const event = await getAdminEvent()
  if (!event) return <NoEvent />
  const [s, cats] = await Promise.all([eventStats(event.id), listCategories(event.id)])
  const days = daysUntil(event.eventDate, event.timezone)
  const n = (k: string) => Number(s[k] ?? 0)
  const pendingLists = Math.max(0, n('participants') - n('wishlistsFilled'))

  const cards: Array<{ label: string; value: string | number; hint?: string; tone: string; href?: string }> = [
    { label: 'Dias pra farofa', value: days < 0 ? 'Já foi!' : days === 0 ? 'HOJE!' : days, hint: formatDateLong(event.eventDate), tone: 'bg-natal text-creme' },
    { label: 'Participantes', value: n('participants'), tone: 'bg-white', href: '/admin/envolvidos' },
    { label: 'Convites enviados', value: `${n('invitesSent')}/${n('participants')}`, hint: 'marcados manualmente', tone: 'bg-dourado', href: '/admin/convites' },
    { label: 'Resultados revelados', value: `${n('revealed')}/${n('assignments')}`, hint: 'sem spoiler, prometo', tone: 'bg-alegre text-white' },
    { label: 'Listas preenchidas', value: n('wishlistsFilled'), tone: 'bg-white' },
    { label: 'Listas pendentes', value: pendingLists, hint: pendingLists ? 'hora do lembrete!' : 'todo mundo pediu!', tone: pendingLists ? 'bg-creme-escuro' : 'bg-white', href: '/admin/convites' },
    { label: 'Presenças confirmadas', value: n('attendanceYes'), hint: `+${n('companions')} acompanhantes · ${n('attendanceMaybe')} talvez · ${n('attendanceNo')} não`, tone: 'bg-white' },
    { label: 'Restrições cadastradas', value: n('restrictions'), hint: 'tretas evitadas', tone: 'bg-pinheiro text-creme', href: '/admin/modalidades' },
  ]

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-center gap-4">
        <SantaFace className="h-20 w-20 -rotate-6" />
        <div>
          <h1 className="font-display text-4xl text-natal sm:text-5xl">
            {event.name} {event.edition}
          </h1>
          <p className="font-round text-lg font-semibold">
            {event.isActive ? '🟢 Edição ativa' : '⚪ Edição inativa'} · {event.mainSlogan}
          </p>
        </div>
      </header>

      <section aria-label="Indicadores" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map((c, i) => {
          const body = (
            <div className={`card h-full p-4 ${c.tone} ${i % 2 ? 'rotate-[0.7deg]' : '-rotate-[0.7deg]'}`}>
              <p className="font-round text-sm font-bold uppercase opacity-80">{c.label}</p>
              <p className="mt-1 font-display text-4xl sm:text-5xl">{c.value}</p>
              {c.hint ? <p className="mt-1 text-sm font-semibold opacity-80">{c.hint}</p> : null}
            </div>
          )
          return c.href ? (
            <Link key={c.label} href={c.href} className="block transition hover:-translate-y-0.5">
              {body}
            </Link>
          ) : (
            <div key={c.label}>{body}</div>
          )
        })}
      </section>

      <section className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-3xl">🎁 Sorteios</h2>
          <Link href="/admin/modalidades" className="btn btn-sm btn-gold">
            Gerenciar
          </Link>
        </div>
        {cats.length === 0 ? (
          <p className="mt-3 text-lg">Nenhuma modalidade ainda. Crie “Amigo do Bem”, “Amigo da Onça”…</p>
        ) : (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {cats.map((c) => (
              <li key={c.id} className="flex items-center justify-between rounded-2xl border-[3px] border-tinta bg-creme p-3">
                <div>
                  <p className="font-round text-xl font-bold">{c.name}</p>
                  <p className="text-base">
                    {c.members} participantes · {c.drawId ? `sorteado (v${c.drawVersion}) · ${c.revealed}/${c.members} abriram` : 'ainda não sorteado'}
                  </p>
                </div>
                <span className="text-3xl" aria-hidden>
                  {c.drawId ? '🔒' : '⏳'}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 rounded-xl bg-dourado/40 p-3 font-round font-semibold">
          🙈 Por aqui você nunca vê quem tirou quem — nem você mesma(o) estraga a própria surpresa.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <Link href="/admin/envolvidos" className="btn btn-xl btn-red">
          ➕ Cadastrar envolvidos
        </Link>
        <Link href="/admin/gifs" className="btn btn-xl btn-green">
          🎬 Gerar GIFs de convite
        </Link>
        <Link href="/admin/convites" className="btn btn-xl btn-pine">
          📲 Enviar convites
        </Link>
      </section>
    </div>
  )
}
