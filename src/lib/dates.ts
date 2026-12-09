/** Datas no fuso do evento (padrão America/Sao_Paulo). Funções puras. */

/** Offset (minutos) de um fuso num instante UTC. */
function tzOffsetMinutes(utc: Date, timeZone: string): number {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
  const parts = Object.fromEntries(dtf.formatToParts(utc).map((p) => [p.type, p.value]))
  const asUtc = Date.UTC(+parts.year!, +parts.month! - 1, +parts.day!, +parts.hour!, +parts.minute!, +parts.second!)
  return (asUtc - utc.getTime()) / 60000
}

/** Converte data+hora "de parede" num fuso para um instante UTC. */
export function zonedToUtc(date: string, time: string | null, timeZone: string): Date {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  const [hh, mm] = (time ?? '00:00').split(':').map(Number) as [number, number]
  const guess = new Date(Date.UTC(y, m - 1, d, hh, mm))
  const offset = tzOffsetMinutes(guess, timeZone)
  const first = new Date(guess.getTime() - offset * 60000)
  const offset2 = tzOffsetMinutes(first, timeZone)
  return offset2 === offset ? first : new Date(guess.getTime() - offset2 * 60000)
}

export interface Countdown {
  done: boolean
  days: number
  hours: number
  minutes: number
  seconds: number
}

export function countdown(target: Date, now: Date = new Date()): Countdown {
  const diff = Math.max(0, target.getTime() - now.getTime())
  const s = Math.floor(diff / 1000)
  return {
    done: diff === 0,
    days: Math.floor(s / 86400),
    hours: Math.floor((s % 86400) / 3600),
    minutes: Math.floor((s % 3600) / 60),
    seconds: s % 60,
  }
}

/** Dias inteiros (no calendário do fuso) até a data do evento. */
export function daysUntil(date: string, timeZone: string, now: Date = new Date()): number {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
  const a = Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10))
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  return Math.round((Date.UTC(y, m - 1, d) - a) / 86400000)
}

export function formatDateLong(date: string): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  return new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(y, m - 1, d)),
  )
}

export function formatMoney(v: number | null | undefined): string {
  if (v === null || v === undefined) return ''
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: v % 1 ? 2 : 0 }).format(v)
}

export function valueRange(min: number | null, max: number | null): string | null {
  if (min !== null && max !== null) return min === max ? formatMoney(min) : `${formatMoney(min)} a ${formatMoney(max)}`
  if (max !== null) return `até ${formatMoney(max)}`
  if (min !== null) return `a partir de ${formatMoney(min)}`
  return null
}
