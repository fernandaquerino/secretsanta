'use client'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { addMyDish, removeMyDish } from '@/app/eu/actions'
import { useToast } from '@/components/ui/Toast'
import type { MenuCourse, MenuItemRecord } from '@/lib/types'

export const COURSES: Array<{ v: MenuCourse; label: string; emoji: string }> = [
  { v: 'entradas', label: 'Entradas', emoji: '🥟' },
  { v: 'principais', label: 'Pratos principais', emoji: '🍗' },
  { v: 'acompanhamentos', label: 'Acompanhamentos', emoji: '🥗' },
  { v: 'sobremesas', label: 'Sobremesas', emoji: '🍮' },
  { v: 'bebidas', label: 'Bebidas', emoji: '🥤' },
]

type Row = MenuItemRecord & { who: string | null; mine: boolean }

export function MenuBoard({ items }: { items: Row[] }) {
  const [course, setCourse] = useState<MenuCourse>('acompanhamentos')
  const [name, setName] = useState('')
  const [pending, start] = useTransition()
  const toast = useToast()
  const router = useRouter()

  return (
    <div className="space-y-6">
      {COURSES.map((c) => {
        const list = items.filter((i) => i.course === c.v)
        return (
          <section key={c.v} className="card p-4" aria-labelledby={`c-${c.v}`}>
            <h2 id={`c-${c.v}`} className="font-display text-3xl">
              <span aria-hidden>{c.emoji}</span> {c.label}
            </h2>
            {list.length === 0 ? (
              <p className="mt-2 text-lg text-tinta/60">Ninguém se candidatou ainda. Oportunidade de ouro!</p>
            ) : (
              <ul className="mt-3 divide-y-2 divide-dashed divide-tinta/20">
                {list.map((i) => (
                  <li key={i.id} className="flex items-center justify-between gap-3 py-2">
                    <div>
                      <p className="font-round text-xl font-bold">{i.name}</p>
                      <p className="text-base text-tinta/70">{i.who ? `Por conta de: ${i.who}` : 'Sem responsável (ainda)'}{i.notes ? ` · ${i.notes}` : ''}</p>
                    </div>
                    {i.mine ? (
                      <button type="button" className="btn btn-sm btn-cream" disabled={pending} aria-label={`Remover ${i.name}`}
                        onClick={() => start(async () => { const r = await removeMyDish(i.id); toast(r.ok ? r.message ?? 'Removido' : r.error, r.ok ? 'success' : 'error'); router.refresh() })}>
                        🗑️
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )
      })}

      <form
        className="card space-y-3 bg-dourado p-4"
        onSubmit={(e) => {
          e.preventDefault()
          start(async () => {
            const r = await addMyDish({ course, name })
            toast(r.ok ? r.message ?? 'Anotado!' : r.error, r.ok ? 'success' : 'error')
            if (r.ok) {
              setName('')
              router.refresh()
            }
          })
        }}
      >
        <h2 className="font-display text-3xl">🙋 Eu levo!</h2>
        <div className="grid gap-3 sm:grid-cols-[1fr_2fr]">
          <label>
            <span className="field-label">Categoria</span>
            <select className="field" value={course} onChange={(e) => setCourse(e.target.value as MenuCourse)}>
              {COURSES.map((c) => (
                <option key={c.v} value={c.v}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="field-label">Prato</span>
            <input className="field" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="Farofa da vó (receita secreta)" />
          </label>
        </div>
        <button type="submit" className="btn btn-red w-full" disabled={pending || !name.trim()}>
          Anotar meu prato
        </button>
      </form>
    </div>
  )
}
