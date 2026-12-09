'use client'
import { useState } from 'react'
import { buildGifLayers } from '@/gif/layers'
import { renderGif } from '@/gif/client'
import { REVEAL_PHRASES, gifFilename } from '@/gif/texts'
import { downloadBlob } from '@/lib/client/clipboard'
import { useConfirm } from '@/components/ui/ConfirmDialog'
import { useToast } from '@/components/ui/Toast'

/**
 * GIF da revelação — OPCIONAL e só existe depois que o participante
 * autorizado descobriu o amigo secreto. Gerado no próprio aparelho
 * (Web Worker) e NUNCA enviado ao servidor.
 */
export function RevealGifButton({ caricatureUrl, name, brand, edition, categoryName }: { caricatureUrl: string | null; name: string; brand: string; edition: string; categoryName: string }) {
  const [progress, setProgress] = useState<number | null>(null)
  const confirm = useConfirm()
  const toast = useToast()

  if (!caricatureUrl) return null

  const make = async () => {
    const ok = await confirm({
      title: '⚠️ Segredo de Estado!',
      body: (
        <>
          <p>O GIF mostra quem você tirou e fica salvo só no seu aparelho.</p>
          <p>
            <strong>Não compartilhe antes da confraternização</strong> — nem no grupo da família, nem no status, nem “só pra minha mãe”.
          </p>
        </>
      ),
      confirmLabel: 'Prometo! Gerar GIF',
      cancelLabel: 'Melhor não',
    })
    if (!ok) return
    try {
      setProgress(0)
      const layers = await buildGifLayers({ caricatureUrl, headline: REVEAL_PHRASES.headline, kicker: REVEAL_PHRASES.kicker, name, brand })
      const blob = await renderGif(layers, { onProgress: setProgress })
      downloadBlob(blob, gifFilename(edition, 'amigo-secreto', categoryName))
      toast('GIF salvo no seu aparelho! Agora bico calado. 🤫')
    } catch {
      toast('Não consegui gerar o GIF neste aparelho.', 'error')
    } finally {
      setProgress(null)
    }
  }

  return (
    <button type="button" className="btn btn-white w-full" onClick={make} disabled={progress !== null}>
      {progress !== null ? `Gerando GIF… ${Math.round(progress * 100)}%` : '🎞️ Gerar GIF da revelação (segredo!)'}
    </button>
  )
}
