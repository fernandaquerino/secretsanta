/**
 * Cena dos GIFs do QUERINOEL — função pura e determinística.
 *
 * O mesmo código roda:
 *   - no Web Worker (OffscreenCanvas) para gerar o GIF;
 *   - na thread principal para a prévia animada;
 *   - no fundo da revelação (neve e partículas douradas).
 *
 * Tudo depende só do número do quadro, então o GIF fecha o loop sem "pulo".
 * Para manter o arquivo leve, o fundo é estático (pré-renderizado) e só se
 * movem: caricatura, neve, partículas e pisca-pisca.
 */

export const GIF = {
  size: 480,
  fps: 12,
  frames: 48, // 4 s × 12 fps
  /** atraso por quadro (o formato GIF trabalha em centésimos de segundo) */
  delayMs: 80,
} as const

/** Mude quando o visual dos GIFs mudar: todos ficam "desatualizados". */
export const GIF_ENGINE_VERSION = 'gif-v1'

export type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
export type Drawable = CanvasImageSource

export interface SceneLayers<T extends Drawable = Drawable> {
  /** 480×480 estático: luz quente, bokeh, raios e brilho */
  background: T
  /** caricatura já com moldura de adesivo (quadrada) */
  caricature: T
  /** fita vermelha com a frase principal */
  ribbon: T
  /** placa de madeira com frase curta + nome */
  sign: T
  /** selo "QUERINOEL 2026" */
  brand: T
}

const TAU = Math.PI * 2

/** Quadros por pose da caricatura (2 => 6 poses/s, ainda suave e ~metade do tamanho). */
export const POSE_HOLD = 2

/** pseudo-aleatório determinístico (mulberry32) */
export function seeded(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const dims = (d: Drawable) => {
  const x = d as { width: number | { baseVal: { value: number } }; height: number | { baseVal: { value: number } } }
  const w = typeof x.width === 'number' ? x.width : x.width.baseVal.value
  const h = typeof x.height === 'number' ? x.height : x.height.baseVal.value
  return { w, h }
}

/** Movimento suave da caricatura (rotação, escala e translação), em loop perfeito. */
export function caricatureMotion(p: number) {
  return {
    rotation: (3.5 * Math.PI) / 180 * Math.sin(TAU * p),
    scale: 1 + 0.035 * Math.sin(TAU * 2 * p),
    dx: 7 * Math.sin(TAU * p + Math.PI / 2),
    dy: -8 * Math.abs(Math.sin(TAU * 2 * p)),
  }
}

/** Flocos de neve caindo. `p` em [0,1); velocidades inteiras => loop perfeito. */
export function drawSnow(ctx: Ctx2D, p: number, w: number, h: number, count = 42, seed = 7) {
  const rnd = seeded(seed)
  ctx.save()
  ctx.fillStyle = 'rgba(255,255,255,0.92)'
  for (let i = 0; i < count; i++) {
    const x0 = rnd() * w
    const y0 = rnd() * h
    const speed = 1 + Math.floor(rnd() * 2)
    const r = 1.2 + rnd() * 2.8
    const drift = 6 + rnd() * 10
    const phase = rnd()
    const y = ((y0 + p * (h + 20) * speed) % (h + 20)) - 10
    const x = x0 + Math.sin(TAU * (p * speed + phase)) * drift
    ctx.beginPath()
    ctx.arc(x, y, r, 0, TAU)
    ctx.fill()
  }
  ctx.restore()
}

/** Partículas douradas subindo e cintilando. */
export function drawSparkles(ctx: Ctx2D, p: number, w: number, h: number, count = 26, seed = 21) {
  const rnd = seeded(seed)
  ctx.save()
  for (let i = 0; i < count; i++) {
    const x0 = rnd() * w
    const y0 = rnd() * h
    const speed = 1 + Math.floor(rnd() * 2)
    const size = 1.6 + rnd() * 3.2
    const phase = rnd()
    const y = h - (((h - y0) + p * h * speed) % h)
    const x = x0 + Math.sin(TAU * (p + phase)) * 8
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(TAU * (p * 2 + phase)))
    ctx.globalAlpha = tw
    ctx.fillStyle = i % 3 === 0 ? '#FFF3C4' : '#FFD27A'
    // estrelinha de 4 pontas
    ctx.beginPath()
    ctx.moveTo(x, y - size * 2)
    ctx.quadraticCurveTo(x, y, x + size * 2, y)
    ctx.quadraticCurveTo(x, y, x, y + size * 2)
    ctx.quadraticCurveTo(x, y, x - size * 2, y)
    ctx.quadraticCurveTo(x, y, x, y - size * 2)
    ctx.fill()
  }
  ctx.restore()
}

const BULBS = ['#E5323E', '#FFD24A', '#3FA45B', '#5DA9E9', '#F28C9B']

/** Pisca-pisca no topo: fio + lâmpadas acendendo em sequência. */
export function drawLights(ctx: Ctx2D, p: number, w: number, count = 11) {
  const sag = 14
  const yOf = (t: number) => 10 + Math.sin(t * Math.PI * count) ** 2 * sag
  ctx.save()
  ctx.strokeStyle = '#2A1A14'
  ctx.lineWidth = 2.5
  ctx.beginPath()
  for (let i = 0; i <= 60; i++) {
    const t = i / 60
    const x = -6 + (w + 12) * t
    if (i === 0) ctx.moveTo(x, yOf(t))
    else ctx.lineTo(x, yOf(t))
  }
  ctx.stroke()
  const step = Math.floor(p * 8) // 8 trocas por loop
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count
    const x = -6 + (w + 12) * t
    const y = yOf(t)
    const on = (i + step) % 3 !== 0
    const color = BULBS[i % BULBS.length]!
    if (on) {
      const g = ctx.createRadialGradient(x, y + 9, 0, x, y + 9, 16)
      g.addColorStop(0, color + 'cc')
      g.addColorStop(1, color + '00')
      ctx.fillStyle = g
      ctx.fillRect(x - 16, y - 7, 32, 32)
    }
    ctx.fillStyle = '#2A1A14'
    ctx.fillRect(x - 3.5, y - 1, 7, 5)
    ctx.beginPath()
    ctx.ellipse(x, y + 9, 5, 8, 0, 0, TAU)
    ctx.fillStyle = on ? color : '#4a3a30'
    ctx.fill()
    ctx.lineWidth = 1.5
    ctx.stroke()
  }
  ctx.restore()
}

/** Quadro `frame` (0..GIF.frames-1) da cena completa. */
export function renderFrame(ctx: Ctx2D, frame: number, layers: SceneLayers) {
  const S = GIF.size
  const f = ((frame % GIF.frames) + GIF.frames) % GIF.frames
  const p = f / GIF.frames
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalAlpha = 1
  ctx.drawImage(layers.background, 0, 0, S, S)

  drawSparkles(ctx, p, S, S)

  // caricatura: a pose muda a cada POSE_HOLD quadros (neve/luzes seguem a 12 fps).
  // Quadros com a mesma pose viram quase só "transparente" no delta => arquivo bem menor.
  const m = caricatureMotion((Math.floor(f / POSE_HOLD) * POSE_HOLD) / GIF.frames)
  const c = dims(layers.caricature)
  const size = 262
  ctx.save()
  ctx.translate(240 + m.dx, 244 + m.dy)
  ctx.rotate(m.rotation)
  ctx.scale(m.scale, m.scale)
  ctx.drawImage(layers.caricature, -size / 2, -size / 2, size, (size * c.h) / c.w)
  ctx.restore()

  // selo da marca, colado no canto da caricatura
  const b = dims(layers.brand)
  ctx.save()
  ctx.translate(124 + m.dx, 138 + m.dy)
  ctx.rotate(-0.16)
  ctx.drawImage(layers.brand, -b.w / 2, -b.h / 2)
  ctx.restore()

  drawSnow(ctx, p, S, S)
  drawLights(ctx, p, S)

  const r = dims(layers.ribbon)
  ctx.drawImage(layers.ribbon, (S - r.w) / 2, 38)
  const s = dims(layers.sign)
  ctx.drawImage(layers.sign, (S - s.w) / 2, S - s.h - 6)
  ctx.restore()
}
