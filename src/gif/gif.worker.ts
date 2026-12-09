/// <reference lib="webworker" />
/**
 * Web Worker de geração de GIF: compõe os quadros num OffscreenCanvas e
 * codifica com gifenc sem travar a tela do admin/participante.
 * Recebe camadas já prontas (ImageBitmap), então não depende de fontes.
 */
import { GIF, type SceneLayers } from './scene'
import { produceGif } from './produce'

export type GifWorkerRequest = { type: 'render'; layers: SceneLayers<ImageBitmap> }
export type GifWorkerResponse =
  | { type: 'progress'; value: number }
  | { type: 'done'; buffer: ArrayBuffer }
  | { type: 'error'; message: string }

const scope = self as unknown as DedicatedWorkerGlobalScope

scope.onmessage = async (e: MessageEvent<GifWorkerRequest>) => {
  if (e.data?.type !== 'render') return
  try {
    const canvas = new OffscreenCanvas(GIF.size, GIF.size)
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) throw new Error('OffscreenCanvas 2D indisponível')
    const bytes = await produceGif(ctx, e.data.layers, {
      onProgress: (value) => scope.postMessage({ type: 'progress', value } satisfies GifWorkerResponse),
    })
    Object.values(e.data.layers).forEach((b) => b.close())
    const buffer = bytes.slice().buffer as ArrayBuffer
    scope.postMessage({ type: 'done', buffer } satisfies GifWorkerResponse, [buffer])
  } catch (err) {
    scope.postMessage({ type: 'error', message: err instanceof Error ? err.message : 'Falha ao gerar GIF' } satisfies GifWorkerResponse)
  }
}
