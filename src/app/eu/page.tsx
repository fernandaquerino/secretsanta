import Link from 'next/link'
import { requireParticipantPage } from '@/lib/server/session'
import { eventTargetIso, loadHome } from '@/lib/server/participant-data'
import { mediaUrl } from '@/lib/server/access'
import { Lights } from '@/components/brand/Lights'
import { Countdown } from '@/components/brand/Countdown'
import { Logo } from '@/components/brand/Logo'
import { Polaroid } from '@/components/brand/Polaroid'
import { Caricature } from '@/components/brand/Caricature'
import { Bokeh, Bow, WoodenSign } from '@/components/brand/Decor'
import { GiftBox } from '@/components/brand/Illustrations'
import { FadeIn, StickerDrop } from '@/components/ui/Motion'
import { CATEGORY_STYLE, KIND_LABEL } from '@/components/participant/categoryStyle'
import { phrasePool, pick } from '@/lib/phrases'
import { valueRange } from '@/lib/dates'

export default async function ParticipantHome() {
  const { participant, event } = await requireParticipantPage()
  const home = await loadHome(participant.id, event)
  const name = participant.nickname || participant.name
  const revealed = home.categories.filter((c) => c.revealed)
  const pending = home.categories.filter((c) => c.drawn && !c.revealed)
  const tip = pick(phrasePool('home', home.messages))

  return (
    <div className="space-y-12">
      {/* ===== HERO: noite dourada + capa da família ===== */}
      <section className="bokeh relative -mx-4 overflow-hidden px-4 pb-12 pt-6 text-center text-creme">
        <Bokeh />
        <Lights count={12} className="relative" />
        <div className="relative">
          <Logo size="lg" edition={event.edition} className="mt-2" />
          <p className="mx-auto mt-4 max-w-md font-round text-xl font-semibold text-creme">{event.mainSlogan}</p>

          <FadeIn delay={0.1} className="relative mx-auto mt-8 max-w-xl">
            <Bow className="absolute -top-7 left-1/2 z-10 w-24 -translate-x-1/2" />
            {event.coverPath ? (
              <div className="sticker-frame rotate-[-1deg]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={mediaUrl('cover', event.id, event.updatedAt)} alt="Capa da Família Querino" className="w-full bg-noite object-cover" loading="eager" />
              </div>
            ) : (
              <WoodenSign kicker="Família">Querino</WoodenSign>
            )}
          </FadeIn>
        </div>
      </section>

      {/* ===== SAUDAÇÃO com a própria caricatura ===== */}
      <section className="relative -mt-6 flex flex-col items-center text-center">
        <StickerDrop rotate={-2}>
          <WoodenSign as="h1" kicker={event.welcomeTitle}>
            {name}!
          </WoodenSign>
        </StickerDrop>
        {participant.caricaturePath ? (
          <FadeIn delay={0.2} className="mt-6">
            <Caricature src={mediaUrl('caricature', participant.id, participant.updatedAt)} name={name} size="lg" sway pop priority />
            <p className="mt-3 font-round text-lg font-bold text-natal">Olha você aí! Lindo(a) como sempre. 😎</p>
          </FadeIn>
        ) : null}
        <p className="mx-auto mt-6 max-w-xl text-xl leading-relaxed">{event.welcomeMessage}</p>
      </section>

      {/* ===== CONTAGEM ===== */}
      <section aria-labelledby="contagem" className="text-center">
        <h2 id="contagem" className="font-display text-3xl text-pinheiro">
          Faltam para a farofa
        </h2>
        <div className="mt-2">
          <Countdown target={eventTargetIso(event)} />
        </div>
      </section>

      {/* ===== CAIXAS DE PRESENTE ===== */}
      <section aria-labelledby="sorteios" id="sorteios" className="scroll-mt-24">
        <h2 id="sorteios" className="text-center font-display text-4xl text-natal">
          {home.categories.length > 1 ? 'Seus presentes misteriosos' : 'Seu presente misterioso'}
        </h2>
        {pending.length ? (
          <p className="mt-1 text-center font-round text-lg font-semibold">Toque na caixa pra descobrir quem você tirou! 👇</p>
        ) : null}
        {home.categories.length === 0 ? (
          <p className="card mt-4 p-6 text-center text-lg">Você ainda não está em nenhum sorteio. A organização já foi avisada (ou vai ser, agora).</p>
        ) : (
          <ul className={`mt-6 grid gap-6 ${home.categories.length > 1 ? 'sm:grid-cols-2' : ''}`}>
            {home.categories.map((c, i) => {
              const st = CATEGORY_STYLE[c.color]
              const kind = KIND_LABEL[c.kind]
              const range = valueRange(c.minValue, c.maxValue)
              return (
                <li key={c.id}>
                  <FadeIn delay={i * 0.08} className="card overflow-hidden">
                    <div className={`${st.paper} ${st.text} border-b-[3px] border-tinta px-5 py-3`}>
                      <p className="font-display text-3xl">
                        <span aria-hidden>{kind.emoji}</span> {c.name}
                      </p>
                      <p className="font-round font-semibold opacity-90">{c.description || kind.tagline}</p>
                    </div>
                    <div className="flex flex-col items-center p-5 text-center">
                      {c.drawn && !c.revealed ? (
                        <Link href={`/eu/revelar/${c.id}`} aria-label={`Abrir o presente de ${c.name}`} className="rounded-3xl">
                          <GiftBox className="h-36 w-36 animate-wiggle motion-reduce:animate-none" color={st.box} ribbon={st.ribbon} />
                        </Link>
                      ) : (
                        <GiftBox className="h-32 w-32" color={st.box} ribbon={st.ribbon} open={c.revealed} />
                      )}
                      {range ? <p className="sticker mt-2 bg-dourado">💸 {range}</p> : null}
                      {!c.drawn ? (
                        <p className="mt-4 text-lg font-semibold">Ainda não foi sorteado. Segura a ansiedade! ⏳</p>
                      ) : c.revealed ? (
                        <div className="mt-4 flex w-full flex-col gap-3">
                          <Link href={`/eu/amigo/${c.id}`} className="btn btn-green w-full">
                            🎁 Presentes do meu amigo secreto
                          </Link>
                          <Link href={`/eu/revelar/${c.id}`} className="btn btn-cream w-full">
                            🔁 Ver a revelação de novo
                          </Link>
                        </div>
                      ) : (
                        <Link href={`/eu/revelar/${c.id}`} className="btn btn-xl btn-red mt-4 w-full">
                          Descobrir quem eu tirei! 🤫
                        </Link>
                      )}
                    </div>
                  </FadeIn>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {/* ===== AÇÕES ===== */}
      <section aria-label="O que você quer fazer?" className="grid gap-4 sm:grid-cols-2">
        <ActionLink href="/eu/lista" tone="btn-gold" icon="📝" title="Minha lista de exigências">
          {home.wishlistCount === 0 ? 'Vazia! Seu amigo secreto tá perdido.' : `${home.wishlistCount} ${home.wishlistCount === 1 ? 'pedido' : 'pedidos'} na cartinha`}
        </ActionLink>
        {revealed.length === 1 ? (
          <ActionLink href={`/eu/amigo/${revealed[0]!.id}`} tone="btn-green" icon="🎁" title="Presentes do meu amigo secreto">
            Veja o que a pessoa pediu
          </ActionLink>
        ) : (
          <ActionLink href="#sorteios" tone="btn-green" icon="🎁" title="Presentes do meu amigo secreto">
            {revealed.length ? 'Escolha a modalidade acima' : 'Primeiro descubra quem você tirou'}
          </ActionLink>
        )}
        <ActionLink href="/eu/manual" tone="btn-pine" icon="📖" title="Informações da farofa">
          {home.attendance?.status === 'yes' ? 'Presença confirmada ✅' : home.attendance ? 'Data, local e regras' : 'Confirme sua presença!'}
        </ActionLink>
        {event.features.menu ? (
          <ActionLink href="/eu/cardapio" tone="btn-red" icon="🍗" title="O Que Interessa de Verdade">
            O cardápio da ceia
          </ActionLink>
        ) : null}
        {event.features.gallery ? (
          <ActionLink href="/eu/vergonha" tone="btn-white" icon="📸" title="Arquivo de Vergonha da Família" wide>
            Natais passados que ninguém esquece
          </ActionLink>
        ) : null}
      </section>

      {home.extras.length ? (
        <section aria-label="Mais fotos da família" className="-mx-4 flex snap-x gap-5 overflow-x-auto px-6 py-6">
          {home.extras.map((ph, i) => (
            <Polaroid key={ph.id} src={mediaUrl('family', ph.id)} alt={ph.caption ?? 'Foto da família'} caption={ph.caption} rotate={i % 2 ? 3 : -3} className="w-48 shrink-0 snap-center" />
          ))}
        </section>
      ) : null}

      <aside className="card flex items-start gap-3 bg-dourado p-4" role="note">
        <span className="text-3xl" aria-hidden>
          🔐
        </span>
        <p className="text-lg">
          <strong>Este link é só seu.</strong> Quem tiver ele vê o seu sorteio. Não encaminhe, não poste, não mostre pra tia fofoqueira. {tip}
        </p>
      </aside>
    </div>
  )
}

function ActionLink({ href, tone, icon, title, children, wide }: { href: string; tone: string; icon: string; title: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <Link href={href} className={`btn btn-xl ${tone} !justify-start gap-4 text-left ${wide ? 'sm:col-span-2' : ''}`}>
      <span className="text-4xl" aria-hidden>
        {icon}
      </span>
      <span className="flex flex-col">
        <span>{title}</span>
        <span className="font-body text-base font-semibold opacity-90">{children}</span>
      </span>
    </Link>
  )
}
