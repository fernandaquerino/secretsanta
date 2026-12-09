'use client'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { addMessage, deleteMessage, toggleMessage } from '@/app/admin/actions/content'
import type { CustomMessageRecord, MessageKind } from '@/lib/types'
import { useToast } from '@/components/ui/Toast'

const KINDS: Array<{ k: MessageKind; label: string; where: string }> = [
  { k: 'suspense', label: '🥁 Suspense', where: 'Durante a caixa tremendo na revelação' },
  { k: 'reveal', label: '🎉 Revelação', where: 'Logo depois de mostrar quem a pessoa tirou' },
  { k: 'wishlist_saved', label: '📮 Lista salva', where: 'Ao salvar um pedido na cartinha' },
  { k: 'empty_wishlist', label: '🤷 Lista vazia', where: 'Quando o amigo secreto ainda não pediu nada' },
  { k: 'menu', label: '🍗 Cardápio', where: 'No topo do cardápio' },
  { k: 'home', label: '🏠 Início', where: 'Dica no rodapé da página inicial' },
]

export function MessagesEditor({ messages, defaults }: { messages: CustomMessageRecord[]; defaults: Record<MessageKind, string[]> }) {
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [pending, start] = useTransition()
  const toast = useToast()
  const router = useRouter()
  const run = (p: Promise<{ ok: boolean; error?: string; message?: string }>) =>
    start(async () => {
      const r = await p
      if (!r.ok) toast(r.error ?? 'Erro', 'error')
      else if (r.message) toast(r.message)
      router.refresh()
    })

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {KINDS.map(({ k, label, where }) => {
        const mine = messages.filter((m) => m.kind === k)
        return (
          <section key={k} className="card p-4">
            <h2 className="font-display text-2xl">{label}</h2>
            <p className="text-base text-tinta/70">{where}</p>
            <ul className="mt-3 space-y-2">
              {mine.map((m) => (
                <li key={m.id} className="flex items-center gap-2 rounded-xl border-2 border-tinta bg-white p-2">
                  <label className="flex flex-1 items-center gap-2">
                    <input type="checkbox" className="h-5 w-5 accent-alegre" checked={m.enabled} disabled={pending} onChange={(e) => run(toggleMessage(m.id, e.target.checked))} aria-label="Ativa" />
                    <span className={m.enabled ? '' : 'line-through opacity-60'}>{m.text}</span>
                  </label>
                  <button type="button" className="btn btn-sm btn-cream" aria-label="Apagar frase" disabled={pending} onClick={() => run(deleteMessage(m.id))}>
                    🗑️
                  </button>
                </li>
              ))}
            </ul>
            <form
              className="mt-3 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                const text = drafts[k]?.trim()
                if (!text) return
                run(addMessage({ kind: k, text }))
                setDrafts((d) => ({ ...d, [k]: '' }))
              }}
            >
              <label className="sr-only" htmlFor={`m-${k}`}>Nova frase</label>
              <input id={`m-${k}`} className="field" maxLength={300} value={drafts[k] ?? ''} onChange={(e) => setDrafts((d) => ({ ...d, [k]: e.target.value }))} placeholder="Nova frase…" />
              <button type="submit" className="btn btn-red" disabled={pending}>➕</button>
            </form>
            <details className="mt-3">
              <summary className="cursor-pointer font-round font-semibold">Frases padrão ({defaults[k].length})</summary>
              <ul className="mt-2 list-disc pl-6 text-base">
                {defaults[k].map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </details>
          </section>
        )
      })}
    </div>
  )
}
