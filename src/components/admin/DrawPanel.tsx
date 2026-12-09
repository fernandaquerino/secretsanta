'use client'
import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { cancelCategoryDraw, drawCategory } from '@/app/admin/actions/categories'
import { useConfirm } from '@/components/ui/ConfirmDialog'
import { useToast } from '@/components/ui/Toast'

/**
 * Controle do sorteio. Mostra só contagens — nunca os pares.
 * Envia o drawId que está vendo (controle otimista de concorrência).
 */
export function DrawPanel({
  categoryId,
  name,
  drawId,
  version,
  drawnAt,
  members,
  revealed,
  forbidRepeat,
}: {
  categoryId: string
  name: string
  drawId: string | null
  version: number | null
  drawnAt: string | null
  members: number
  revealed: number
  forbidRepeat: boolean
}) {
  const [pending, start] = useTransition()
  const confirm = useConfirm()
  const toast = useToast()
  const router = useRouter()

  const doDraw = async () => {
    if (!drawId) {
      const ok = await confirm({
        title: '🎲 Sortear agora?',
        body: (
          <>
            <p>
              Vamos sortear <strong>{name}</strong> com {members} participantes, respeitando todas as restrições.
            </p>
            <p>Depois do sorteio, participantes e restrições desta modalidade ficam trancados. Você não vai ver o resultado. 🙈</p>
          </>
        ),
        confirmLabel: 'Sortear!',
      })
      if (!ok) return
      return run(false)
    }
    const ok = await confirm({
      title: '🔁 Refazer o sorteio?',
      body: <p>O sorteio atual de {name} será descartado e todo mundo recebe um amigo secreto novo.</p>,
      confirmLabel: 'Refazer',
      tone: 'danger',
    })
    if (!ok) return
    if (revealed > 0) {
      const sure = await confirm({
        title: '🚨 ATENÇÃO: já abriram!',
        body: (
          <>
            <p>
              <strong>
                {revealed} {revealed === 1 ? 'pessoa já viu' : 'pessoas já viram'}
              </strong>{' '}
              quem tirou. Se refizer, elas vão ter um resultado diferente — e alguém pode ter comprado presente já.
            </p>
            <p>Avise a família antes!</p>
          </>
        ),
        confirmLabel: 'Refazer mesmo assim',
        tone: 'danger',
        typeToConfirm: 'REFAZER',
      })
      if (!sure) return
      return run(true)
    }
    return run(false)
  }

  const run = (allowRevealed: boolean) =>
    start(async () => {
      const r = await drawCategory(categoryId, drawId, allowRevealed)
      toast(r.ok ? r.message ?? 'Sorteado!' : r.error, r.ok ? 'success' : 'error')
      router.refresh()
    })

  const doCancel = async () => {
    if (!drawId) return
    const ok = await confirm({
      title: 'Cancelar sorteio?',
      body: (
        <>
          <p>A modalidade volta a ficar editável e ninguém terá amigo secreto nela até sortear de novo.</p>
          {revealed > 0 ? (
            <p className="font-bold text-natal">
              {revealed} {revealed === 1 ? 'pessoa já abriu' : 'pessoas já abriram'} o resultado!
            </p>
          ) : null}
        </>
      ),
      confirmLabel: 'Cancelar sorteio',
      cancelLabel: 'Voltar',
      tone: 'danger',
      typeToConfirm: revealed > 0 ? 'CANCELAR' : undefined,
    })
    if (!ok) return
    start(async () => {
      const r = await cancelCategoryDraw(categoryId, drawId, revealed > 0)
      toast(r.ok ? r.message ?? 'Cancelado' : r.error, r.ok ? 'success' : 'error')
      router.refresh()
    })
  }

  return (
    <section className={`card p-5 ${drawId ? 'bg-alegre/15' : 'bg-dourado/30'}`} aria-labelledby="draw-title" aria-busy={pending}>
      <h2 id="draw-title" className="font-display text-3xl">
        {drawId ? '🔒 Sorteado!' : '🎲 Sorteio'}
      </h2>
      {drawId ? (
        <p className="mt-1 text-lg">
          Versão {version} · {drawnAt ? new Date(drawnAt).toLocaleString('pt-BR') : ''} ·{' '}
          <strong>
            {revealed}/{members}
          </strong>{' '}
          já abriram o presente.
        </p>
      ) : (
        <p className="mt-1 text-lg">
          {members < 2 ? 'Precisa de pelo menos 2 participantes.' : `${members} participantes prontos. O sorteio roda no servidor, com aleatoriedade criptográfica.`}
        </p>
      )}
      {forbidRepeat ? <p className="mt-1 text-base">Regra ativa: ninguém tira a mesma pessoa em modalidades diferentes.</p> : null}
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" className={`btn ${drawId ? 'btn-cream' : 'btn-xl btn-red'}`} disabled={pending || members < 2} onClick={doDraw}>
          {pending ? 'Sorteando…' : drawId ? '🔁 Refazer sorteio' : '🎲 SORTEAR AGORA!'}
        </button>
        {drawId ? (
          <button type="button" className="btn btn-cream" disabled={pending} onClick={doCancel}>
            🔓 Cancelar sorteio
          </button>
        ) : null}
      </div>
    </section>
  )
}
