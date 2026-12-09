'use client'
import { useState } from 'react'
import { GifPreview } from '@/components/gif/GifPreview'
import { buildGifLayers } from '@/gif/layers'
import { renderGif, supportsWorkerRendering } from '@/gif/client'
import type { SceneLayers } from '@/gif/scene'

export function GifLab() {
  const [layers, setLayers] = useState<SceneLayers<HTMLCanvasElement> | null>(null)
  const [status, setStatus] = useState('')
  const [gifUrl, setGifUrl] = useState<string | null>(null)
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-6">
      <h1 className="font-display text-3xl text-natal">Laboratório de GIF</h1>
      <input
        type="file"
        accept="image/*"
        data-testid="lab-image"
        onChange={async (e) => {
          const f = e.target.files?.[0]
          if (!f) return
          const l = await buildGifLayers({ caricatureUrl: URL.createObjectURL(f), headline: 'ATENÇÃO, FULANINHA!', kicker: 'Seu amigo secreto foi sorteado!', name: 'Fulaninha', brand: 'QUERINOEL 2026' })
          setLayers(l)
          setStatus('camadas prontas')
        }}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <GifPreview layers={layers} label="prévia" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {gifUrl ? <img src={gifUrl} alt="GIF gerado" data-testid="lab-gif" className="w-full rounded-2xl" /> : <div />}
      </div>
      <button
        type="button"
        className="btn btn-red"
        disabled={!layers}
        data-testid="lab-generate"
        onClick={async () => {
          const t0 = performance.now()
          const blob = await renderGif(layers!, { onProgress: (p) => setStatus(`gerando ${Math.round(p * 100)}%`) })
          setGifUrl(URL.createObjectURL(blob))
          setStatus(`pronto: ${(blob.size / 1024).toFixed(0)} KB em ${((performance.now() - t0) / 1000).toFixed(1)} s (worker: ${supportsWorkerRendering()})`)
        }}
      >
        Gerar GIF
      </button>
      <p data-testid="lab-status" className="font-mono">{status}</p>
    </main>
  )
}
