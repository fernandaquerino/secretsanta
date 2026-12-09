'use client'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { deleteMenuItem, saveMenuItem } from '@/app/admin/actions/content'
import { COURSES } from '@/components/participant/MenuBoard'
import type { MenuCourse, MenuItemRecord } from '@/lib/types'
import { useToast } from '@/components/ui/Toast'

export function MenuAdmin({ items, people }: { items: MenuItemRecord[]; people: Array<{ id: string; name: string; nickname: string | null }> }) {
  const [course, setCourse] = useState<MenuCourse>('principais')
  const [name, setName] = useState('')
  const [who, setWho] = useState('')
  const [notes, setNotes] = useState('')
  const [pending, start] = useTransition()
  const toast = useToast()
  const router = useRouter()
  const personName = (id: string | null) => people.find((p) => p.id === id)?.nickname || people.find((p) => p.id === id)?.name

  return (
    <div className="space-y-6">
      <form
        className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4"
        onSubmit={(e) => {
          e.preventDefault()
          start(async () => {
            const r = await saveMenuItem({ course, name, responsibleParticipantId: who || null, notes })
            toast(r.ok ? r.message ?? 'Salvo' : r.error, r.ok ? 'success' : 'error')
            if (r.ok) {
              setName('')
              setNotes('')
              router.refresh()
            }
          })
        }}
      >
        <label>
          <span className="field-label">Categoria</span>
          <select className="field" value={course} onChange={(e) => setCourse(e.target.value as MenuCourse)}>
            {COURSES.map((c) => (
              <option key={c.v} value={c.v}>{c.label}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="field-label">Prato</span>
          <input className="field" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="Peru com farofa" />
        </label>
        <label>
          <span className="field-label">Responsável</span>
          <select className="field" value={who} onChange={(e) => setWho(e.target.value)}>
            <option value="">— ninguém ainda —</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>{p.nickname || p.name}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="field-label">Obs.</span>
          <input className="field" maxLength={300} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </label>
        <button type="submit" className="btn btn-red sm:col-span-2 lg:col-span-4" disabled={pending || !name.trim()}>
          ➕ Adicionar prato
        </button>
      </form>
      <div className="grid gap-4 md:grid-cols-2">
        {COURSES.map((c) => (
          <section key={c.v} className="card p-4">
            <h2 className="font-display text-2xl">{c.emoji} {c.label}</h2>
            <ul className="mt-2 space-y-2">
              {items.filter((i) => i.course === c.v).map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-2 rounded-xl border-2 border-tinta bg-white p-2">
                  <span>
                    <strong>{i.name}</strong> — {personName(i.responsibleParticipantId) ?? i.responsibleName ?? 'sem responsável'}
                    {i.notes ? <span className="text-tinta/70"> · {i.notes}</span> : null}
                  </span>
                  <button type="button" className="btn btn-sm btn-cream" aria-label={`Remover ${i.name}`} disabled={pending}
                    onClick={() => start(async () => { const r = await deleteMenuItem(i.id); toast(r.ok ? r.message ?? 'Ok' : r.error, r.ok ? 'success' : 'error'); router.refresh() })}>
                    🗑️
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}
