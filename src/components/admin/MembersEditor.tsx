'use client'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { setCategoryMembers } from '@/app/admin/actions/categories'
import { useToast } from '@/components/ui/Toast'

export function MembersEditor({
  categoryId,
  people,
  memberIds,
  locked,
}: {
  categoryId: string
  people: Array<{ id: string; name: string; nickname: string | null }>
  memberIds: string[]
  locked: boolean
}) {
  const [sel, setSel] = useState(new Set(memberIds))
  const [pending, start] = useTransition()
  const toast = useToast()
  const router = useRouter()
  const dirty = sel.size !== memberIds.length || memberIds.some((m) => !sel.has(m))

  if (people.length === 0) return <p className="mt-2 text-lg">Cadastre os envolvidos primeiro.</p>

  return (
    <div className="mt-3 space-y-3">
      {!locked ? (
        <div className="flex gap-2">
          <button type="button" className="btn btn-sm btn-cream" onClick={() => setSel(new Set(people.map((p) => p.id)))}>
            Todo mundo
          </button>
          <button type="button" className="btn btn-sm btn-cream" onClick={() => setSel(new Set())}>
            Ninguém
          </button>
        </div>
      ) : (
        <p className="rounded-xl bg-dourado/40 p-3 font-round font-semibold">🔒 Sorteio feito: participantes trancados. Cancele o sorteio para alterar.</p>
      )}
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {people.map((p) => (
          <li key={p.id}>
            <label className={`flex items-center gap-2 rounded-xl border-[3px] border-tinta px-3 py-2 font-round font-semibold ${sel.has(p.id) ? 'bg-alegre text-white' : 'bg-white'} ${locked ? 'opacity-80' : 'cursor-pointer'}`}>
              <input
                type="checkbox"
                className="h-5 w-5 accent-dourado"
                checked={sel.has(p.id)}
                disabled={locked}
                onChange={(e) => {
                  const n = new Set(sel)
                  if (e.target.checked) n.add(p.id)
                  else n.delete(p.id)
                  setSel(n)
                }}
              />
              <span className="truncate">{p.nickname || p.name}</span>
            </label>
          </li>
        ))}
      </ul>
      <p className="font-round font-semibold">{sel.size} selecionados</p>
      {!locked ? (
        <button
          type="button"
          className="btn btn-red"
          disabled={!dirty || pending}
          onClick={() =>
            start(async () => {
              const r = await setCategoryMembers(categoryId, [...sel])
              toast(r.ok ? r.message ?? 'Salvo!' : r.error, r.ok ? 'success' : 'error')
              router.refresh()
            })
          }
        >
          {pending ? 'Salvando…' : '💾 Salvar participantes'}
        </button>
      ) : null}
    </div>
  )
}
