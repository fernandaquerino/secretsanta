/**
 * Laço de produção do GIF — o mesmo no Web Worker e no plano B (thread principal).
 * Duas passadas: amostras para a paleta global, depois quadro a quadro em streaming
 * (memória baixa: nunca guarda os 48 quadros em RGBA ao mesmo tempo).
 */
import { GIF, renderFrame, type Ctx2D, type SceneLayers } from './scene'
import { buildPalette, createGifStream } from './encoder'

export interface ProduceOptions {
  onProgress?: (fraction: number) => void
  /** cede a vez ao navegador entre quadros (plano B na thread principal) */
  yieldEvery?: () => Promise<void>
  shouldStop?: () => boolean
}

export async function produceGif(ctx: Ctx2D, layers: SceneLayers, opts: ProduceOptions = {}): Promise<Uint8Array> {
  const S = GIF.size
  const grab = (f: number) => {
    renderFrame(ctx, f, layers)
    return ctx.getImageData(0, 0, S, S).data
  }
  const samples = [0, 12, 24, 36].map((f) => new Uint8ClampedArray(grab(f)))
  const palette = buildPalette(samples, 255)
  const stream = createGifStream(S, S, palette, GIF.delayMs)
  for (let f = 0; f < GIF.frames; f++) {
    if (opts.shouldStop?.()) throw new DOMException('Cancelado', 'AbortError')
    stream.addFrame(grab(f))
    opts.onProgress?.((f + 1) / GIF.frames)
    if (opts.yieldEvery) await opts.yieldEvery()
  }
  return stream.finish()
}
