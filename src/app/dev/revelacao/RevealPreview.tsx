'use client'
import { useState } from 'react'
import { RevealExperience } from '@/components/participant/RevealExperience'
import { DEFAULT_PHRASES } from '@/lib/phrases'
import type { ActionResult, RevealPayload } from '@/lib/types'

/**
 * Pré-visualização de DESENVOLVIMENTO com dados fictícios.
 * Nenhuma imagem fica no código: escolha uma arte local para testar.
 */
export function RevealPreview() {
  const [img, setImg] = useState<string | null>(null)
  const [key, setKey] = useState(0)

  const mockReveal = async (categoryId: string): Promise<ActionResult<RevealPayload>> => {
    await new Promise((r) => setTimeout(r, 400))
    return {
      ok: true,
      data: {
        categoryId,
        categoryName: 'Amigo do Bem',
        firstTime: true,
        revealedAt: new Date().toISOString(),
        phrase: DEFAULT_PHRASES.reveal[0]!,
        receiver: { id: 'demo', name: 'Pessoa Fictícia', nickname: 'Fulaninha', caricatureUrl: img },
      },
    }
  }

  return (
    <>
      <label className="my-3 block rounded-xl bg-creme p-3 font-round font-semibold">
        Imagem de teste (opcional):{' '}
        <input
          type="file"
          accept="image/*"
          data-testid="dev-image"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) {
              setImg(URL.createObjectURL(f))
              setKey((k) => k + 1)
            }
          }}
        />
      </label>
      <RevealExperience
        key={key}
        categoryId="demo"
        categoryName="Amigo do Bem"
        alreadyRevealed={false}
        boxColor="#B52C36"
        ribbonColor="#E8BF67"
        suspense={DEFAULT_PHRASES.suspense}
        speed="fast"
        soundsAllowed={false}
        confettiAllowed
        brand="QUERINOEL 2026"
        edition="2026"
        reveal={mockReveal}
      />
    </>
  )
}
