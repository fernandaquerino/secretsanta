'use client'
/**
 * Camadas estáticas dos GIFs, montadas na thread principal (onde as fontes
 * da página já estão carregadas) e depois enviadas ao Worker como ImageBitmap.
 * Visual inspirado nas caricaturas: luz dourada, veludo, madeira e adesivo.
 */
import { dancing, fredoka, lilita } from '@/app/fonts'
import { GIF, seeded, type SceneLayers } from './scene'

export interface GifContent {
  /** URL do proxy privado (/api/media/caricature/...) */
  caricatureUrl: string
  headline: string
  kicker: string
  name: string
  /** ex.: "QUERINOEL 2026" */
  brand: string
}

const INK = '#2A1A14'
const TAU = Math.PI * 2

function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = Math.ceil(w)
  c.height = Math.ceil(h)
  const ctx = c.getContext('2d')!
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  return { c, ctx }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

/** Ajusta o tamanho da fonte até o texto caber na largura. */
function fitFont(ctx: CanvasRenderingContext2D, text: string, family: string, weight: number, max: number, min: number, width: number) {
  let size = max
  for (; size > min; size -= 1) {
    ctx.font = `${weight} ${size}px ${family}`
    if (ctx.measureText(text).width <= width) break
  }
  ctx.font = `${weight} ${size}px ${family}`
  return size
}

export async function ensureFonts() {
  if (typeof document === 'undefined' || !document.fonts) return
  await Promise.all([
    document.fonts.load(`400 40px ${lilita.style.fontFamily}`),
    document.fonts.load(`700 50px ${dancing.style.fontFamily}`),
    document.fonts.load(`700 20px ${fredoka.style.fontFamily}`),
  ]).catch(() => undefined)
}

export async function loadCaricature(url: string): Promise<ImageBitmap> {
  const res = await fetch(url, { cache: 'no-store', credentials: 'same-origin' })
  if (!res.ok) throw new Error('Não consegui carregar a caricatura (cadastre a imagem primeiro).')
  return createImageBitmap(await res.blob())
}

/* ------------------------------ camadas ------------------------------ */

export function backgroundLayer(): HTMLCanvasElement {
  const S = GIF.size
  const { c, ctx } = canvas(S, S)
  const g = ctx.createLinearGradient(0, 0, 0, S)
  g.addColorStop(0, '#2c1d12')
  g.addColorStop(0.55, '#1d140d')
  g.addColorStop(1, '#173a2a')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, S, S)

  // raios suaves atrás da caricatura (estáticos = arquivo leve)
  ctx.save()
  ctx.translate(240, 238)
  for (let i = 0; i < 18; i++) {
    ctx.rotate(TAU / 18)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.arc(0, 0, 420, -0.07, 0.07)
    ctx.closePath()
    ctx.fillStyle = 'rgba(255, 210, 122, 0.07)'
    ctx.fill()
  }
  ctx.restore()

  // bokeh dourado
  const rnd = seeded(99)
  for (let i = 0; i < 22; i++) {
    const x = rnd() * S
    const y = rnd() * S
    const r = 14 + rnd() * 46
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r)
    const tone = ['255,210,122', '255,186,96', '255,232,170', '240,140,90'][i % 4]
    rg.addColorStop(0, `rgba(${tone},${0.18 + rnd() * 0.3})`)
    rg.addColorStop(1, `rgba(${tone},0)`)
    ctx.fillStyle = rg
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }

  // brilho atrás da caricatura
  const glow = ctx.createRadialGradient(240, 238, 40, 240, 238, 230)
  glow.addColorStop(0, 'rgba(255, 214, 140, 0.45)')
  glow.addColorStop(1, 'rgba(255, 214, 140, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, S, S)
  return c
}

/** Caricatura em moldura de adesivo (contorno branco + traço de tinta + sombra). */
export function caricatureLayer(img: ImageBitmap): HTMLCanvasElement {
  const size = 560
  const pad = 24
  const { c, ctx } = canvas(size, size)
  const box = size - pad * 2
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.55)'
  ctx.shadowBlur = 24
  ctx.shadowOffsetY = 12
  roundRect(ctx, pad, pad, box, box, 56)
  ctx.fillStyle = '#fff'
  ctx.fill()
  ctx.restore()
  roundRect(ctx, pad, pad, box, box, 56)
  ctx.lineWidth = 6
  ctx.strokeStyle = INK
  ctx.stroke()
  // imagem "cover" (recorta o centro se não for quadrada)
  const inner = 16
  const ix = pad + inner
  const iw = box - inner * 2
  const s = Math.max(iw / img.width, iw / img.height)
  const dw = img.width * s
  const dh = img.height * s
  ctx.save()
  roundRect(ctx, ix, ix, iw, iw, 42)
  ctx.clip()
  ctx.fillStyle = '#f6ddb0'
  ctx.fillRect(ix, ix, iw, iw)
  ctx.drawImage(img, ix + (iw - dw) / 2, ix + (iw - dh) / 2, dw, dh)
  ctx.restore()
  return c
}

/** Fita vermelha (veludo) com pontas recortadas. */
export function ribbonLayer(text: string): HTMLCanvasElement {
  const w = 452
  const h = 74
  const { c, ctx } = canvas(w, h)
  const body = { x: 30, y: 6, w: w - 60, h: h - 18 }
  // pontas
  ctx.fillStyle = '#7d1b23'
  ctx.strokeStyle = INK
  ctx.lineWidth = 4
  for (const side of [-1, 1]) {
    const x0 = side < 0 ? body.x + 12 : body.x + body.w - 12
    const x1 = side < 0 ? 4 : w - 4
    ctx.beginPath()
    ctx.moveTo(x0, body.y + 14)
    ctx.lineTo(x1, body.y + 14)
    ctx.lineTo(x1 + side * -14, body.y + 14 + (body.h) / 2)
    ctx.lineTo(x1, body.y + body.h + 10)
    ctx.lineTo(x0, body.y + body.h + 10)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }
  const g = ctx.createLinearGradient(0, body.y, 0, body.y + body.h)
  g.addColorStop(0, '#d23a44')
  g.addColorStop(1, '#8a1f28')
  roundRect(ctx, body.x, body.y, body.w, body.h, 12)
  ctx.fillStyle = g
  ctx.fill()
  ctx.stroke()
  // brilho de veludo
  roundRect(ctx, body.x + 8, body.y + 5, body.w - 16, 9, 5)
  ctx.fillStyle = 'rgba(255,255,255,0.18)'
  ctx.fill()

  const family = lilita.style.fontFamily
  fitFont(ctx, text, family, 400, 34, 16, body.w - 30)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const ty = body.y + body.h / 2 + 2
  ctx.lineWidth = 7
  ctx.strokeStyle = INK
  ctx.strokeText(text, w / 2, ty)
  ctx.fillStyle = '#FFF0D5'
  ctx.fillText(text, w / 2, ty)
  return c
}

/** Placa de madeira com laço: frase curta + nome em letra cursiva dourada. */
export function signLayer(kicker: string, name: string): HTMLCanvasElement {
  const w = 404
  const h = 136
  const { c, ctx } = canvas(w, h)
  const plank = { x: 10, y: 30, w: w - 20, h: h - 36 }

  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.55)'
  ctx.shadowBlur = 14
  ctx.shadowOffsetY = 6
  roundRect(ctx, plank.x, plank.y, plank.w, plank.h, 22)
  const wood = ctx.createLinearGradient(0, plank.y, 0, plank.y + plank.h)
  wood.addColorStop(0, '#8a5530')
  wood.addColorStop(0.5, '#6b3f22')
  wood.addColorStop(1, '#53301a')
  ctx.fillStyle = wood
  ctx.fill()
  ctx.restore()
  // veios da madeira
  ctx.save()
  roundRect(ctx, plank.x, plank.y, plank.w, plank.h, 22)
  ctx.clip()
  const rnd = seeded(5)
  ctx.strokeStyle = 'rgba(0,0,0,0.16)'
  ctx.lineWidth = 1.5
  for (let i = 0; i < 9; i++) {
    const y = plank.y + 8 + i * 11 + rnd() * 4
    ctx.beginPath()
    ctx.moveTo(plank.x, y)
    ctx.bezierCurveTo(plank.x + 120, y + rnd() * 6 - 3, plank.x + 260, y + rnd() * 6 - 3, plank.x + plank.w, y)
    ctx.stroke()
  }
  ctx.restore()
  roundRect(ctx, plank.x, plank.y, plank.w, plank.h, 22)
  ctx.lineWidth = 5
  ctx.strokeStyle = '#3f2312'
  ctx.stroke()
  roundRect(ctx, plank.x + 7, plank.y + 7, plank.w - 14, plank.h - 14, 16)
  ctx.lineWidth = 2.5
  ctx.strokeStyle = 'rgba(232,191,103,0.7)'
  ctx.stroke()

  // laço
  ctx.save()
  ctx.translate(w / 2, 30)
  ctx.lineWidth = 3
  ctx.strokeStyle = '#5c141b'
  ctx.fillStyle = '#c8323d'
  for (const sx of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.bezierCurveTo(sx * 30, -34, sx * 58, -18, sx * 46, 4)
    ctx.bezierCurveTo(sx * 36, 16, sx * 14, 8, 0, 0)
    ctx.fill()
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.ellipse(0, 0, 10, 9, 0, 0, TAU)
  ctx.fill()
  ctx.stroke()
  ctx.restore()

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  // frase curta
  fitFont(ctx, kicker, fredoka.style.fontFamily, 700, 19, 11, plank.w - 40)
  ctx.fillStyle = '#E8BF67'
  ctx.fillText(kicker, w / 2, plank.y + 24)
  // nome
  fitFont(ctx, name, dancing.style.fontFamily, 700, 50, 22, plank.w - 40)
  const ny = plank.y + 64
  ctx.fillStyle = '#3f2312'
  ctx.fillText(name, w / 2, ny + 3)
  ctx.shadowColor = 'rgba(255,210,122,0.55)'
  ctx.shadowBlur = 10
  ctx.fillStyle = '#FFD27A'
  ctx.fillText(name, w / 2, ny)
  return c
}

/** Selo "QUERINOEL 2026". */
export function brandLayer(text: string): HTMLCanvasElement {
  const probe = canvas(10, 10).ctx
  probe.font = `400 20px ${lilita.style.fontFamily}`
  const tw = probe.measureText(text).width
  const w = tw + 36
  const h = 40
  const { c, ctx } = canvas(w + 6, h + 6)
  roundRect(ctx, 3, 3, w, h, h / 2)
  const g = ctx.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, '#d23a44')
  g.addColorStop(1, '#8a1f28')
  ctx.fillStyle = g
  ctx.fill()
  ctx.lineWidth = 3.5
  ctx.strokeStyle = INK
  ctx.stroke()
  ctx.font = `400 20px ${lilita.style.fontFamily}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#FFF0D5'
  ctx.fillText(text, 3 + w / 2, 3 + h / 2 + 1)
  return c
}

/** Monta todas as camadas de um GIF a partir dos assets cadastrados. */
export async function buildGifLayers(content: GifContent): Promise<SceneLayers<HTMLCanvasElement>> {
  await ensureFonts()
  const img = await loadCaricature(content.caricatureUrl)
  try {
    return {
      background: backgroundLayer(),
      caricature: caricatureLayer(img),
      ribbon: ribbonLayer(content.headline),
      sign: signLayer(content.kicker, content.name),
      brand: brandLayer(content.brand),
    }
  } finally {
    img.close()
  }
}
