'use client'
import { useEffect, useState } from 'react'
import { countdown, type Countdown as CD } from '@/lib/dates'

const BAUBLES = ['#B52C36', '#438A57', '#C79A3E', '#183D2C']

/** Contagem regressiva em bolas de Natal penduradas. `target` em ISO (UTC). */
export function Countdown({ target }: { target: string }) {
  const [cd, setCd] = useState<CD | null>(null)
  useEffect(() => {
    const t = new Date(target)
    const tick = () => setCd(countdown(t))
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [target])

  if (!cd) return <div className="h-32" aria-hidden />
  if (cd.done) return <p className="gold-script text-5xl">É hoje! Cadê a farofa?! 🎉</p>

  const units: Array<[number, string]> = [
    [cd.days, cd.days === 1 ? 'dia' : 'dias'],
    [cd.hours, 'horas'],
    [cd.minutes, 'min'],
    [cd.seconds, 'seg'],
  ]
  return (
    <div
      role="timer"
      aria-live="off"
      aria-label={`Faltam ${cd.days} dias, ${cd.hours} horas e ${cd.minutes} minutos`}
      className="flex justify-center gap-2 sm:gap-4"
    >
      {units.map(([v, label], i) => (
        <div key={label} className="flex flex-col items-center" style={{ animationDelay: `${i * 0.3}s` }}>
          <span aria-hidden className="h-4 w-0.5 bg-dourado" />
          <span aria-hidden className="-mb-1 h-3 w-5 rounded-t-md border-2 border-tinta bg-dourado" />
          <div
            className={`relative flex h-[4.6rem] w-[4.6rem] flex-col items-center justify-center rounded-full border-[3px] border-tinta shadow-[0_6px_14px_-4px_rgba(0,0,0,0.6)] sm:h-24 sm:w-24 ${i % 2 ? 'animate-sway' : ''} motion-reduce:animate-none`}
            style={{ background: `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.55) 0 10%, transparent 30%), ${BAUBLES[i % BAUBLES.length]}` }}
          >
            <span className="font-display text-3xl leading-none tabular-nums text-creme sm:text-4xl" style={{ textShadow: '2px 2px 0 #2A1A14' }}>
              {String(v).padStart(2, '0')}
            </span>
            <span className="font-round text-xs font-bold uppercase text-creme/90 sm:text-sm">{label}</span>
          </div>
        </div>
      ))}
    </div>
  )
}
