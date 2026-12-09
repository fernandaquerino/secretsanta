import Link from 'next/link'
import { Logo } from '@/components/brand/Logo'
import { Bokeh, WoodenSign } from '@/components/brand/Decor'
import { Lights } from '@/components/brand/Lights'
import { Snow } from '@/components/brand/Snow'
import { Footer } from '@/components/brand/Footer'
import { GiftBox, SantaFace, Turkey, Panettone } from '@/components/brand/Illustrations'
import { getParticipantSession } from '@/lib/server/session'

export const dynamic = 'force-dynamic'

export default async function Home({ searchParams }: PageProps<'/'>) {
  const sp = await searchParams
  const session = await getParticipantSession().catch(() => null)
  const invalid = sp.link === 'invalido'

  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden">
      <Snow />
      <header className="bokeh relative overflow-hidden border-b-4 border-tinta pb-16 pt-4 text-center text-creme">
        <Bokeh />
        <Lights />
        <Logo size="xl" className="relative mt-6" />
        <div className="relative mt-4">
          <WoodenSign kicker="O Natal oficial da">Família Querino</WoodenSign>
        </div>
        <p className="relative mx-auto mt-6 max-w-xl px-6 font-round text-2xl font-semibold">Muita comida, pouco juízo e nenhum silêncio.</p>
        <p className="relative mt-2 font-display text-xl text-dourado">O caos é tradição de família.</p>
        <SantaFace className="absolute -bottom-10 left-4 hidden h-28 w-28 -rotate-12 sm:block" />
        <Turkey className="absolute -bottom-6 right-6 hidden h-24 w-28 rotate-6 sm:block" />
      </header>

      <main className="relative z-10 mx-auto w-full max-w-xl flex-1 px-5 pt-14">
        {invalid ? (
          <div className="card mb-6 border-natal bg-natal p-5 text-creme" role="alert">
            <p className="font-display text-2xl">Ops! Esse link não funciona mais.</p>
            <p className="mt-1 text-lg">Peça um link novinho pra organização da farofa.</p>
          </div>
        ) : null}

        <section className="card relative p-6 text-center">
          <GiftBox className="mx-auto -mt-16 h-28 w-28 animate-wiggle" />
          {session ? (
            <>
              <h1 className="mt-2 font-display text-4xl text-natal">Oi de novo, {session.participant.nickname || session.participant.name}!</h1>
              <p className="mt-3 text-lg">Sua área secreta tá te esperando.</p>
              <Link href="/eu" className="btn btn-xl btn-red mt-6 w-full">
                Entrar na minha área 🎄
              </Link>
            </>
          ) : (
            <>
              <h1 className="mt-2 font-display text-4xl text-natal">Cadê seu link, Querino?</h1>
              <p className="mt-3 text-lg">
                Cada pessoa da família recebe <strong>um link só seu</strong> pelo WhatsApp. É só tocar nele que você entra direto — sem
                senha, sem cadastro, sem drama.
              </p>
              <p className="mt-4 rounded-2xl border-[3px] border-dashed border-tinta/40 bg-creme p-4 font-round text-lg font-semibold">
                Não achou a mensagem? Grita no grupo da família. Alguém vai ouvir. Todo mundo vai ouvir.
              </p>
            </>
          )}
        </section>

        <div className="mt-10 flex items-end justify-center gap-6" aria-hidden>
          <Panettone className="h-20 w-20 -rotate-6" />
          <GiftBox className="h-16 w-16 rotate-6" color="#438A57" ribbon="#B52C36" />
          <Turkey className="h-16 w-20" />
        </div>
        <p className="mt-8 text-center">
          <Link href="/admin" className="font-round font-semibold text-tinta/60 underline underline-offset-4">
            Central de Comando da Farofa
          </Link>
        </p>
      </main>
      <Footer />
    </div>
  )
}
