'use client'
/**
 * Geração de GIF no navegador.
 * Usa Web Worker + OffscreenCanvas quando disponível; senão roda o MESMO
 * código na thread principal, cedendo a vez entre quadros (plano B).
 */
import { GIF, type SceneLayers } from './scene'
import { produceGif } from './produce'
import type { GifWorkerRequest, GifWorkerResponse } from './gif.worker'

export interface RenderGifOptions {
  onProgress?: (fraction: number) => void
  signal?: AbortSignal
}

export function supportsWorkerRendering(): boolean {
  return typeof window !== 'undefined' && typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap !== 'undefined'
}

export async function renderGif(layers: SceneLayers<HTMLCanvasElement>, opts: RenderGifOptions = {}): Promise<Blob> {
  if (opts.signal?.aborted) throw new DOMException('Cancelado', 'AbortError')
  const bytes = supportsWorkerRendering() ? await viaWorker(layers, opts).catch((e) => {
    if (e instanceof DOMException && e.name === 'AbortError') throw e
    console.warn('[querinoel] worker indisponível, usando plano B', e)
    return onMainThread(layers, opts)
  }) : await onMainThread(layers, opts)
  return new Blob([bytes.slice().buffer as ArrayBuffer], { type: 'image/gif' })
}

async function viaWorker(layers: SceneLayers<HTMLCanvasElement>, opts: RenderGifOptions): Promise<Uint8Array> {
  const bitmaps = {
    background: await createImageBitmap(layers.background),
    caricature: await createImageBitmap(layers.caricature),
    ribbon: await createImageBitmap(layers.ribbon),
    sign: await createImageBitmap(layers.sign),
    brand: await createImageBitmap(layers.brand),
  }
  const worker = new Worker(new URL('./gif.worker.ts', import.meta.url), { type: 'module', name: 'querinoel-gif' })
  return new Promise<Uint8Array>((resolve, reject) => {
    const abort = () => {
      worker.terminate()
      reject(new DOMException('Cancelado', 'AbortError'))
    }
    opts.signal?.addEventListener('abort', abort, { once: true })
    worker.onmessage = (e: MessageEvent<GifWorkerResponse>) => {
      const msg = e.data
      if (msg.type === 'progress') opts.onProgress?.(msg.value)
      else {
        opts.signal?.removeEventListener('abort', abort)
        worker.terminate()
        if (msg.type === 'done') resolve(new Uint8Array(msg.buffer))
        else reject(new Error(msg.message))
      }
    }
    worker.onerror = (e) => {
      opts.signal?.removeEventListener('abort', abort)
      worker.terminate()
      reject(new Error(e.message || 'Erro no worker'))
    }
    worker.postMessage({ type: 'render', layers: bitmaps } satisfies GifWorkerRequest, Object.values(bitmaps))
  })
}

async function onMainThread(layers: SceneLayers<HTMLCanvasElement>, opts: RenderGifOptions): Promise<Uint8Array> {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = GIF.size
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Canvas indisponível neste navegador')
  return produceGif(ctx, layers, {
    onProgress: opts.onProgress,
    shouldStop: () => !!opts.signal?.aborted,
    yieldEvery: () => new Promise((r) => setTimeout(r, 0)),
  })
}

/** Hash curto das entradas (detecta GIF desatualizado e evita regerar à toa). */
export async function gifInputHash(parts: unknown): Promise<string> {
  const data = new TextEncoder().encode(JSON.stringify(parts))
  const digest = await crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(digest)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('')
}
