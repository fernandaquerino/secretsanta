'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { revealAction } from '@/app/eu/actions'
import type { RevealPayload } from '@/lib/types'
import { Bokeh, LightRays, PopMarks, WoodenSign } from '@/components/brand/Decor'
import { Caricature } from '@/components/brand/Caricature'
import { sfx, soundOn } from '@/lib/client/sfx'
import { AmbientParticles } from '@/components/gif/AmbientParticles'
import { AnimatedName } from './AnimatedName'
import { RevealGifButton } from './RevealGifButton'

type Stage = 'ready' | 'suspense' | 'countdown' | 'burst' | 'revealed' | 'error'
const SPEED = { fast: 0.6, normal: 1, dramatic: 1.5 } as const
const CONFETTI_COLORS = ['#B52C36', '#E8BF67', '#438A57', '#FFF0D5', '#FFD27A']

/** Pré-carrega a caricatura para ela aparecer inteira no "TCHARAM". */
function preload(url: string | null, timeoutMs = 4000): Promise<void> {
  if (!url) return Promise.resolve()
  return new Promise((resolve) => {
    const img = new Image()
    const done = () => resolve()
    const t = setTimeout(done, timeoutMs)
    img.onload = img.onerror = () => {
      clearTimeout(t)
      done()
    }
    img.src = url
  })
}

/**
 * Revelação cinematográfica.
 * SEGURANÇA: nada do resultado existe no HTML desta página. O nome e a
 * caricatura só chegam pela ação de servidor, depois do clique em "Abrir".
 */
export function RevealExperience(props: {
  categoryId: string
  categoryName: string
  alreadyRevealed: boolean
  boxColor: string
  ribbonColor: string
  suspense: string[]
  speed: keyof typeof SPEED
  soundsAllowed: boolean
  confettiAllowed: boolean
  /** "QUERINOEL 2026" — para o GIF opcional da revelação */
  brand: string
  edition: string
  /** injetável apenas para a pré-visualização de desenvolvimento */
  reveal?: typeof revealAction
}) {
  const reduce = !!useReducedMotion()
  const [stage, setStage] = useState<Stage>('ready')
  const [payload, setPayload] = useState<RevealPayload | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [msgIndex, setMsgIndex] = useState(0)
  const [intensity, setIntensity] = useState(0)
  const [count, setCount] = useState(3)
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([])
  const ready = useRef<Promise<RevealPayload | null> | null>(null)
  const cached = useRef<RevealPayload | null>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const runId = useRef(0)

  const sound = props.soundsAllowed && soundOn()
  const k = reduce ? 0.3 : SPEED[props.speed]

  const clearTimers = () => {
    timers.current.forEach(clearTimeout)
    timers.current = []
  }
  useEffect(() => clearTimers, [])
  const wait = (ms: number) => new Promise<void>((r) => timers.current.push(setTimeout(r, ms)))

  const fireConfetti = useCallback(async () => {
    if (!props.confettiAllowed || reduce) return
    const confetti = (await import('canvas-confetti')).default
    const base = { colors: CONFETTI_COLORS, disableForReducedMotion: true, zIndex: 60 }
    confetti({ ...base, particleCount: 160, spread: 110, startVelocity: 58, origin: { y: 0.55 }, shapes: ['circle', 'square'] })
    confetti({ ...base, particleCount: 50, spread: 140, startVelocity: 40, origin: { y: 0.5 }, shapes: ['star'], scalar: 1.4 })
    const end = Date.now() + 1400
    const side = () => {
      confetti({ ...base, particleCount: 6, angle: 60, spread: 60, origin: { x: 0, y: 0.75 } })
      confetti({ ...base, particleCount: 6, angle: 120, spread: 60, origin: { x: 1, y: 0.75 } })
      if (Date.now() < end) requestAnimationFrame(side)
    }
    side()
  }, [props.confettiAllowed, reduce])

  /** Busca o resultado (uma vez) e pré-carrega a caricatura. */
  const fetchResult = useCallback((): Promise<RevealPayload | null> => {
    if (cached.current) return Promise.resolve(cached.current)
    if (!ready.current) {
      ready.current = (props.reveal ?? revealAction)(props.categoryId).then(async (res) => {
        if (!res.ok) {
          ready.current = null
          setError(res.error)
          return null
        }
        await preload(res.data.receiver.caricatureUrl)
        cached.current = res.data
        setPayload(res.data)
        return res.data
      })
    }
    return ready.current
  }, [props])

  const showResult = useCallback(
    async (id: number) => {
      const data = await fetchResult()
      if (id !== runId.current) return
      if (!data) {
        clearTimers()
        setStage('error')
        return
      }
      setStage('burst')
      if (sound) {
        sfx.pop()
        sfx.fanfare()
      }
      void fireConfetti()
      await wait(reduce ? 150 : 650)
      if (id !== runId.current) return
      setStage('revealed')
      if (sound) sfx.bells()
      setTimeout(() => headingRef.current?.focus(), 80)
    },
    [fetchResult, fireConfetti, reduce, sound],
  )

  const start = useCallback(async () => {
    clearTimers()
    const id = ++runId.current
    setError(null)
    setMsgIndex(0)
    setIntensity(0)
    setCount(3)
    setStage('suspense')
    // o clique é a ação explícita: só aqui o servidor registra e devolve o resultado
    void fetchResult().then((d) => {
      if (!d && id === runId.current) {
        clearTimers()
        setStage('error')
      }
    })
    if (sound) sfx.drumroll(4.4 * k)

    for (let i = 1; i <= 4; i++) {
      await wait(800 * k)
      if (id !== runId.current) return
      setMsgIndex(i)
      setIntensity(i / 4)
      if (sound) sfx.shake()
    }
    setStage('countdown')
    for (const n of [3, 2, 1]) {
      setCount(n)
      if (sound) sfx.shake()
      await wait(Math.max(reduce ? 300 : 560, 700 * k))
      if (id !== runId.current) return
    }
    await showResult(id)
  }, [fetchResult, k, reduce, showResult, sound])

  const skip = () => {
    clearTimers()
    void showResult(runId.current)
  }

  const receiverName = payload ? payload.receiver.nickname || payload.receiver.name : ''
  const showBox = stage === 'ready' || stage === 'suspense' || stage === 'countdown' || stage === 'burst'
  const shaking = stage === 'suspense' || stage === 'countdown'
  const amp = stage === 'countdown' ? 1.15 : intensity

  return (
    <div className="bokeh relative -mx-4 min-h-[calc(100dvh-4.5rem)] overflow-hidden px-4 pb-12 pt-8 text-center text-creme">
      <Bokeh count={18} />
      <AmbientParticles density={stage === 'revealed' ? 1.2 : 0.8} />
      {/* clarão do "TCHARAM" */}
      <AnimatePresence>
        {stage === 'burst' && !reduce ? (
          <motion.div
            aria-hidden
            className="pointer-events-none fixed inset-0 z-50 bg-luz"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.85, 0] }}
            transition={{ duration: 0.6 }}
          />
        ) : null}
      </AnimatePresence>

      <p className="sticker relative mx-auto bg-dourado text-lg text-tinta">🎁 {props.categoryName}</p>

      <AnimatePresence mode="wait">
        {showBox ? (
          <motion.section key="box" exit={{ opacity: 0 }} className="relative mx-auto mt-6 flex max-w-md flex-col items-center">
            <h1 className="relative min-h-[6.5rem] font-display text-4xl sm:text-5xl" style={{ textShadow: '3px 3px 0 #2A1A14' }} aria-live="polite">
              <AnimatePresence mode="wait">
                {stage === 'countdown' ? (
                  <motion.span
                    key={`count-${count}`}
                    className="gold-script block text-[6.5rem] leading-[0.9]"
                    style={{ WebkitTextStroke: '3px #2A1A14', paintOrder: 'stroke fill' }}
                    initial={{ scale: 2.2, opacity: 0, rotate: -12 }}
                    animate={{ scale: 1, opacity: 1, rotate: 0 }}
                    exit={{ scale: 0.5, opacity: 0, transition: { duration: 0.12 } }}
                    transition={{ type: 'spring', stiffness: 320, damping: 16 }}
                  >
                    {count}
                  </motion.span>
                ) : (
                <motion.span
                  key={`${stage}-${msgIndex}`}
                  className="block"
                  initial={{ opacity: 0, y: 14, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, transition: { duration: 0.12 } }}
                  transition={{ duration: 0.25 }}
                >
                  {stage === 'ready'
                    ? props.alreadyRevealed
                      ? 'Quer ver de novo?'
                      : 'Pronto pra descobrir?'
                    : stage === 'burst'
                      ? 'TCHARAAAM!'
                      : props.suspense[msgIndex % props.suspense.length]}
                </motion.span>
                )}
              </AnimatePresence>
            </h1>

            <div className="relative mt-2 flex h-80 w-full items-end justify-center">
              {/* raios surgem com a tensão */}
              <motion.div className="absolute inset-0" animate={{ opacity: shaking ? 0.25 + amp * 0.6 : stage === 'burst' ? 1 : 0 }}>
                <LightRays className="w-[140%]" />
              </motion.div>

              {/* traços de "pop" aparecendo */}
              <AnimatePresence>
                {shaking && amp >= 0.5 ? (
                  <>
                    <motion.div key="pl" className="absolute left-2 top-10" initial={{ scale: 0 }} animate={{ scale: [1, 1.25, 1] }} exit={{ scale: 0 }} transition={{ repeat: Infinity, duration: 0.5 }}>
                      <PopMarks className="w-16" />
                    </motion.div>
                    <motion.div key="pr" className="absolute right-2 top-10" initial={{ scale: 0 }} animate={{ scale: [1, 1.25, 1] }} exit={{ scale: 0 }} transition={{ repeat: Infinity, duration: 0.5, delay: 0.25 }}>
                      <PopMarks className="w-16" flip />
                    </motion.div>
                  </>
                ) : null}
              </AnimatePresence>

              <RevealBox color={props.boxColor} ribbon={props.ribbonColor} stage={stage} amp={amp} reduce={reduce} />
            </div>

            {stage === 'ready' ? (
              <>
                <button type="button" onClick={start} className="btn btn-xl btn-red relative mt-8 w-full">
                  {props.alreadyRevealed ? '🔁 Abrir de novo' : '🎁 ABRIR O PRESENTE!'}
                </button>
                <p className="mt-4 font-round text-lg font-semibold">Não vale gritar o nome. Nem cochichar. 🤫</p>
              </>
            ) : shaking ? (
              <button type="button" onClick={skip} className="btn btn-sm btn-cream relative mt-8">
                ⏭ Pular animação
              </button>
            ) : null}
          </motion.section>
        ) : stage === 'error' ? (
          <motion.section key="error" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="card relative mx-auto mt-10 max-w-md p-6 text-tinta">
            <h1 className="font-display text-3xl text-natal">Ih, travou!</h1>
            <p className="mt-3 text-lg" role="alert">
              {error}
            </p>
            <div className="mt-6 flex flex-col gap-3">
              <button type="button" className="btn btn-red" onClick={() => setStage('ready')}>
                Tentar de novo
              </button>
              <Link href="/eu" className="btn btn-cream">
                Voltar pro início
              </Link>
            </div>
          </motion.section>
        ) : payload ? (
          <motion.section key="revealed" className="relative mx-auto mt-4 max-w-md">
            <motion.p className="font-round text-xl font-bold text-luz" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              Você tirou…
            </motion.p>

            <div className="relative mx-auto mt-4 flex w-full justify-center">
              <LightRays className="w-[170%]" />
              <motion.div
                initial={reduce ? { opacity: 0 } : { y: 160, scale: 0.2, rotate: -25, opacity: 0 }}
                animate={{ y: 0, scale: 1, rotate: 0, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 170, damping: 12 }}
              >
                <Caricature src={payload.receiver.caricatureUrl} name={receiverName} showName={false} size="xl" sway pop priority rotate={-1} />
              </motion.div>
            </div>

            <motion.div initial={{ opacity: 0, scale: 1.8, rotate: -12 }} animate={{ opacity: 1, scale: 1, rotate: -2 }} transition={{ type: 'spring', stiffness: 260, damping: 15, delay: reduce ? 0 : 0.45 }}>
              <WoodenSign as="h2" kicker="Seu amigo secreto" className="-mt-4">
                <span ref={headingRef} tabIndex={-1} className="outline-none">
                  <AnimatedName text={`${receiverName}!`} delay={reduce ? 0 : 0.6} />
                </span>
              </WoodenSign>
            </motion.div>
            {payload.receiver.nickname && payload.receiver.nickname !== payload.receiver.name ? (
              <p className="mt-1 font-round text-lg text-creme/90">({payload.receiver.name})</p>
            ) : null}

            <motion.p
              className="sticker mx-auto mt-6 block w-fit max-w-full -rotate-2 bg-natal px-5 py-2 text-xl text-creme"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: reduce ? 0 : 0.9 }}
            >
              {payload.phrase}
            </motion.p>

            <motion.div className="mt-8 flex flex-col gap-3" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0 : 1.2 }}>
              <Link href={`/eu/amigo/${payload.categoryId}`} className="btn btn-xl btn-gold w-full">
                🎁 Ver a lista de desejos
              </Link>
              <button type="button" className="btn btn-cream w-full" onClick={start}>
                🔁 Repetir animação
              </button>
              <RevealGifButton
                caricatureUrl={payload.receiver.caricatureUrl}
                name={receiverName}
                brand={props.brand}
                edition={props.edition}
                categoryName={props.categoryName}
              />
              <Link href="/eu" className="btn btn-pine w-full">
                🏠 Voltar pro início
              </Link>
              <p className="mt-3 rounded-2xl border-[3px] border-tinta bg-dourado p-3 font-round text-lg font-semibold text-tinta">
                🤐 Bico calado até o dia 25! Se vazar, a culpa é sua.
              </p>
            </motion.div>
          </motion.section>
        ) : null}
      </AnimatePresence>
    </div>
  )
}

/** Caixa de presente com tampa independente (para voar no "TCHARAM"). */
function RevealBox({ color, ribbon, stage, amp, reduce }: { color: string; ribbon: string; stage: Stage; amp: number; reduce: boolean }) {
  const shaking = stage === 'suspense' || stage === 'countdown'
  const burst = stage === 'burst'
  return (
    <motion.div
      className="relative z-10 w-60 sm:w-64"
      animate={
        reduce
          ? { scale: burst ? 0.9 : 1 }
          : shaking
            ? { rotate: [0, -4 - amp * 9, 4 + amp * 9, -3 - amp * 6, 3 + amp * 6, 0], x: [0, -3 - amp * 8, 3 + amp * 8, 0], scale: 1 + amp * 0.1 }
            : burst
              ? { scale: [1.12, 0.92], rotate: 0 }
              : { rotate: [0, -2, 2, 0], y: [0, -6, 0] }
      }
      transition={shaking ? { duration: Math.max(0.18, 0.45 - amp * 0.22), repeat: Infinity } : burst ? { duration: 0.4 } : { duration: 2.6, repeat: Infinity }}
    >
      {/* tampa */}
      <motion.svg
        viewBox="0 0 200 90"
        className="relative z-10 -mb-3 w-full drop-shadow-[4px_4px_0_#2A1A14]"
        animate={burst && !reduce ? { y: -320, x: 60, rotate: 38, opacity: 0 } : burst ? { opacity: 0 } : { y: shaking ? [0, -6 - amp * 10, 0] : 0 }}
        transition={burst ? { duration: 0.6, ease: 'easeOut' } : { duration: 0.3, repeat: shaking ? Infinity : 0 }}
        aria-hidden
      >
        <g stroke="#2A1A14" strokeWidth="5" strokeLinejoin="round">
          <path d="M100 52 C 66 -6, 28 14, 64 50 Z" fill={ribbon} />
          <path d="M100 52 C 134 -6, 172 14, 136 50 Z" fill={ribbon} />
          <rect x="8" y="48" width="184" height="38" rx="9" fill={color} />
          <rect x="88" y="48" width="24" height="38" fill={ribbon} />
          <circle cx="100" cy="50" r="11" fill={ribbon} />
        </g>
      </motion.svg>
      {/* corpo */}
      <svg viewBox="0 0 200 150" className="w-full drop-shadow-[5px_5px_0_#2A1A14]" aria-hidden>
        <g stroke="#2A1A14" strokeWidth="5" strokeLinejoin="round">
          <rect x="20" y="4" width="160" height="140" rx="10" fill={color} />
          <rect x="88" y="4" width="24" height="140" fill={ribbon} />
        </g>
        <g fill="rgb(255 240 213 / 0.55)">
          <circle cx="48" cy="40" r="7" /><circle cx="64" cy="96" r="7" /><circle cx="44" cy="124" r="5" />
          <circle cx="146" cy="44" r="7" /><circle cx="156" cy="104" r="7" /><circle cx="134" cy="128" r="5" />
        </g>
        <path d="M30 14 L 30 60" stroke="#fff" strokeOpacity=".25" strokeWidth="6" strokeLinecap="round" />
      </svg>
    </motion.div>
  )
}
