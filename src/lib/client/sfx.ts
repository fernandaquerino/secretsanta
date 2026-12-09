'use client'
/**
 * Efeitos sonoros sintetizados (WebAudio) — sem arquivos, sem direitos autorais.
 * Nunca toca sozinho: o AudioContext só é criado/retomado após um clique.
 */
import { useCallback, useSyncExternalStore } from 'react'

let ctx: AudioContext | null = null
let master: GainNode | null = null

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    ctx = new AC()
    master = ctx.createGain()
    master.gain.value = 0.35
    master.connect(ctx.destination)
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', gain = 0.6) {
  const a = audio()
  if (!a || !master) return
  const o = a.createOscillator()
  const g = a.createGain()
  o.type = type
  o.frequency.value = freq
  const t = a.currentTime + start
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(master)
  o.start(t)
  o.stop(t + dur + 0.05)
}

function noiseHit(start: number, dur: number, gain = 0.5) {
  const a = audio()
  if (!a || !master) return
  const len = Math.floor(a.sampleRate * dur)
  const buf = a.createBuffer(1, len, a.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len)
  const src = a.createBufferSource()
  src.buffer = buf
  const filter = a.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = 180
  const g = a.createGain()
  g.gain.value = gain
  src.connect(filter).connect(g).connect(master)
  src.start(a.currentTime + start)
}

export const sfx = {
  bells() {
    ;[1568, 2093, 1760, 2349].forEach((f, i) => {
      tone(f, i * 0.09, 0.9, 'sine', 0.35)
      tone(f * 2.01, i * 0.09, 0.4, 'triangle', 0.1)
    })
  },
  drumroll(seconds = 2.2) {
    const hits = Math.floor(seconds * 18)
    for (let i = 0; i < hits; i++) noiseHit(i / 18, 0.08, 0.25 + (i / hits) * 0.5)
  },
  fanfare() {
    ;[523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.35, 'square', 0.18))
    tone(1047, 0.45, 0.9, 'sawtooth', 0.15)
    tone(1319, 0.45, 0.9, 'square', 0.1)
    noiseHit(0.45, 0.3, 0.6)
  },
  pop() {
    tone(660, 0, 0.12, 'triangle', 0.4)
    tone(990, 0.05, 0.1, 'triangle', 0.3)
  },
  shake() {
    noiseHit(0, 0.12, 0.35)
  },
}

/* ---------- música de fundo: "Jingle Bells" (domínio público) ---------- */
const N: Record<string, number> = { C: 523.25, D: 587.33, E: 659.25, F: 698.46, G: 783.99, A: 880, B: 987.77, c: 1046.5 }
const MELODY: Array<[string, number]> = [
  ['E', 1], ['E', 1], ['E', 2], ['E', 1], ['E', 1], ['E', 2], ['E', 1], ['G', 1], ['C', 1.5], ['D', 0.5], ['E', 4],
  ['F', 1], ['F', 1], ['F', 1.5], ['F', 0.5], ['F', 1], ['E', 1], ['E', 1], ['E', 0.5], ['E', 0.5],
  ['E', 1], ['D', 1], ['D', 1], ['E', 1], ['D', 2], ['G', 2],
]
let musicTimer: ReturnType<typeof setTimeout> | null = null

export function startMusic() {
  stopMusic()
  const beat = 0.22
  const loop = () => {
    let t = 0
    for (const [n, d] of MELODY) {
      tone(N[n]!, t, d * beat * 0.95, 'triangle', 0.18)
      t += d * beat
    }
    musicTimer = setTimeout(loop, t * 1000 + 600)
  }
  loop()
}

export function stopMusic() {
  if (musicTimer) clearTimeout(musicTimer)
  musicTimer = null
}

/* ---------- preferência de som (localStorage, padrão: desligado) ---------- */
const KEY = 'qn_sound'
const listeners = new Set<() => void>()
const read = () => (typeof window !== 'undefined' && localStorage.getItem(KEY) === 'on')

export function useSoundPref(): [boolean, (v: boolean) => void] {
  const on = useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    read,
    () => false,
  )
  const set = useCallback((v: boolean) => {
    localStorage.setItem(KEY, v ? 'on' : 'off')
    if (v) audio() // estamos dentro de um clique: libera o áudio
    else stopMusic()
    listeners.forEach((l) => l())
  }, [])
  return [on, set]
}

export function soundOn() {
  return read()
}
