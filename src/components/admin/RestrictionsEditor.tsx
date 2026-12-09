'use client'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { addRestriction, removeRestriction } from '@/app/admin/actions/categories'
import type { RestrictionRecord } from '@/lib/types'
import { useToast } from '@/components/ui/Toast'

type Person = { id: string; name: string; nickname: string | null }

export function RestrictionsEditor({
  categoryId,
  people,
  allPeople,
  restrictions,
  locked,
  globalLocked,
}: {
  categoryId: string
  people: Person[]
  allPeople: Person[]
  restrictions: RestrictionRecord[]
  locked: boolean
  globalLocked: boolean
}) {
  const [giver, setGiver] = useState('')
  const [receiver, setReceiver] = useState('')
  const [both, setBoth] = useState(true)
  const [scope, setScope] = useState<'this' | 'all'>('this')
  const [pending, start] = useTransition()
  const toast = useToast()
  const router = useRouter()
  const name = (id: string) => {
    const p = allPeople.find((x) => x.id === id)
    return p ? p.nickname || p.name : '???'
  }
  const options = scope === 'all' ? allPeople : people
  const canAdd = scope === 'all' ? !globalLocked : !locked

  return (
    <div className="mt-4 space-y-5">
      {restrictions.length ? (
        <ul className="space-y-2">
          {restrictions.map((r) => {
            const removable = r.categoryId ? !locked : !globalLocked
            return (
              <li key={r.id} className="flex items-center justify-between gap-3 rounded-2xl border-[3px] border-tinta bg-white p-3">
                <p className="text-lg">
                  <strong>{name(r.giverId)}</strong> {r.bidirectional ? 'e' : 'não pode tirar'} <strong>{name(r.receiverId)}</strong>
                  {r.bidirectional ? ' não podem se tirar' : ''}
                  {r.bidirectional ? ' ↔️' : ' ➡️'}
                  <span className="ml-2 rounded-full bg-creme px-2 text-sm font-semibold">{r.categoryId ? 'só aqui' : 'todas as modalidades'}</span>
                </p>
                {removable ? (
                  <button
                    type="button"
                    className="btn btn-sm btn-cream"
                    aria-label="Remover restrição"
                    disabled={pending}
                    onClick={() => start(async () => { const x = await removeRestriction(r.id); toast(x.ok ? x.message ?? 'Removida' : x.error, x.ok ? 'success' : 'error'); router.refresh() })}
                  >
                    🗑️
                  </button>
                ) : (
                  <span aria-label="Trancada">🔒</span>
                )}
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="text-lg text-tinta/70">Nenhuma restrição. Paz total (por enquanto).</p>
      )}

      {!locked || !globalLocked ? (
        <form
          className="space-y-3 rounded-2xl border-[3px] border-dashed border-tinta bg-creme p-4"
          onSubmit={(e) => {
            e.preventDefault()
            start(async () => {
              const r = await addRestriction({ categoryId: scope === 'this' ? categoryId : null, giverId: giver, receiverId: receiver, bidirectional: both })
              toast(r.ok ? r.message ?? 'Anotado!' : r.error, r.ok ? 'success' : 'error')
              if (r.ok) {
                setGiver('')
                setReceiver('')
                router.refresh()
              }
            })
          }}
        >
          <div className="flex flex-col gap-2 text-lg sm:flex-row sm:flex-wrap sm:items-center">
            <label className="sr-only" htmlFor="r-giver">Quem</label>
            <select id="r-giver" className="field sm:w-auto" value={giver} onChange={(e) => setGiver(e.target.value)} required>
              <option value="">Quem…</option>
              {options.map((p) => (
                <option key={p.id} value={p.id}>{p.nickname || p.name}</option>
              ))}
            </select>
            <span className="font-round font-bold">não pode tirar</span>
            <label className="sr-only" htmlFor="r-receiver">Quem não pode ser tirado</label>
            <select id="r-receiver" className="field sm:w-auto" value={receiver} onChange={(e) => setReceiver(e.target.value)} required>
              <option value="">…quem</option>
              {options.filter((p) => p.id !== giver).map((p) => (
                <option key={p.id} value={p.id}>{p.nickname || p.name}</option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 font-round font-semibold">
              <input type="checkbox" className="h-5 w-5 accent-natal" checked={both} onChange={(e) => setBoth(e.target.checked)} />
              Vale pros dois lados (recíproca)
            </label>
            <label className="flex items-center gap-2 font-round font-semibold">
              <input type="radio" name="scope" className="h-5 w-5 accent-natal" checked={scope === 'this'} onChange={() => setScope('this')} disabled={locked} />
              Só nesta modalidade
            </label>
            <label className="flex items-center gap-2 font-round font-semibold">
              <input type="radio" name="scope" className="h-5 w-5 accent-natal" checked={scope === 'all'} onChange={() => setScope('all')} disabled={globalLocked} />
              Em todas as modalidades
            </label>
          </div>
          <button type="submit" className="btn btn-red" disabled={pending || !giver || !receiver || !canAdd}>
            ➕ Adicionar restrição
          </button>
        </form>
      ) : (
        <p className="rounded-xl bg-dourado/40 p-3 font-round font-semibold">🔒 Restrições trancadas pelo sorteio.</p>
      )}
    </div>
  )
}
