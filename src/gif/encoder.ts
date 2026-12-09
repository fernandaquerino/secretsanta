/**
 * Codificador GIF otimizado para WhatsApp (gifenc).
 *
 *   1. Paleta GLOBAL única, montada com quadros de amostra — sem cores
 *      "piscando" entre quadros e sem tabela local por quadro.
 *   2. Quadros DELTA: a partir do 2º quadro, todo pixel igual ao quadro
 *      anterior vira o índice transparente (disposal "não descartar").
 *      O LZW comprime essas sequências quase de graça: só o que se mexe
 *      (caricatura, neve, partículas, luzes) ocupa espaço.
 *   3. Sem pontilhado (dithering): áreas lisas comprimem muito melhor.
 */
import { GIFEncoder, applyPalette, quantize, type Palette } from 'gifenc'

export const TRANSPARENT_INDEX = 255
const FILLER: [number, number, number] = [255, 0, 255]

export interface PaletteInfo {
  /** cores reais usadas para mapear pixels (até 255) */
  colors: Palette
  /** paleta gravada no arquivo: colors + slot transparente */
  table: Palette
}

export function buildPalette(samples: Uint8ClampedArray[], maxColors = 255): PaletteInfo {
  const total = samples.reduce((n, s) => n + s.length, 0)
  const joined = new Uint8ClampedArray(total)
  let off = 0
  for (const s of samples) {
    joined.set(s, off)
    off += s.length
  }
  const colors = quantize(joined, Math.min(255, maxColors), { format: 'rgb565' })
  const table = colors.slice()
  while (table.length < TRANSPARENT_INDEX) table.push([0, 0, 0])
  table.push(FILLER)
  return { colors, table }
}

/**
 * Pixels que não mudaram em relação ao quadro anterior viram transparentes.
 * Pura e testável: compor(prev, delta) === cur.
 */
export function deltaIndex(cur: Uint8Array, prev: Uint8Array | null, transparent = TRANSPARENT_INDEX): Uint8Array {
  if (!prev) return cur
  const out = new Uint8Array(cur.length)
  for (let i = 0; i < cur.length; i++) out[i] = cur[i] === prev[i] ? transparent : cur[i]!
  return out
}

/** Reconstrói um quadro a partir do anterior + delta (usado nos testes). */
export function composeDelta(prev: Uint8Array, delta: Uint8Array, transparent = TRANSPARENT_INDEX): Uint8Array {
  const out = new Uint8Array(prev.length)
  for (let i = 0; i < prev.length; i++) out[i] = delta[i] === transparent ? prev[i]! : delta[i]!
  return out
}

export interface StreamingGif {
  addFrame(rgba: Uint8ClampedArray): void
  finish(): Uint8Array
}

export function createGifStream(width: number, height: number, palette: PaletteInfo, delayMs: number): StreamingGif {
  const gif = GIFEncoder()
  let prev: Uint8Array | null = null
  let first = true
  return {
    addFrame(rgba) {
      const cur = applyPalette(rgba, palette.colors, 'rgb565')
      if (first) {
        gif.writeFrame(cur, width, height, { palette: palette.table, delay: delayMs, repeat: 0, dispose: 1 })
        first = false
      } else {
        gif.writeFrame(deltaIndex(cur, prev), width, height, {
          delay: delayMs,
          transparent: true,
          transparentIndex: TRANSPARENT_INDEX,
          dispose: 1,
        })
      }
      prev = cur
    },
    finish() {
      gif.finish()
      return gif.bytes()
    },
  }
}
