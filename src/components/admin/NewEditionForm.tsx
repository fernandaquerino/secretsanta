'use client'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createEdition } from '@/app/admin/actions/event'
import { useToast } from '@/components/ui/Toast'
import { Toggle } from '@/components/ui/Field'

export function NewEditionForm({ events }: { events: Array<{ id: string; label: string }> }) {
  const year = new Date().getFullYear()
  const [edition, setEdition] = useState(String(events.length ? year + 1 : year))
  const [date, setDate] = useState(`${events.length ? year + 1 : year}-12-25`)
  const [copyFrom, setCopyFrom] = useState(events[0]?.id ?? '')
  const [copyParticipants, setCopyParticipants] = useState(true)
  const [copyCategories, setCopyCategories] = useState(true)
  const [activate, setActivate] = useState(true)
  const [pending, start] = useTransition()
  const toast = useToast()
  const router = useRouter()

  return (
    <form
      className="mt-5 space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        start(async () => {
          const r = await createEdition({ edition, eventDate: date, copyFrom: copyFrom || null, copyParticipants, copyCategories, activate })
          toast(r.ok ? r.message ?? 'Criada!' : r.error, r.ok ? 'success' : 'error')
          if (r.ok) router.push('/admin/evento')
        })
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <label>
          <span className="field-label">Edição</span>
          <input className="field" value={edition} onChange={(e) => setEdition(e.target.value)} required maxLength={40} />
        </label>
        <label>
          <span className="field-label">Data da farofa</span>
          <input className="field" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </label>
      </div>
      {events.length ? (
        <>
          <label className="block">
            <span className="field-label">Copiar configurações de</span>
            <select className="field" value={copyFrom} onChange={(e) => setCopyFrom(e.target.value)}>
              <option value="">Começar do zero</option>
              {events.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.label}
                </option>
              ))}
            </select>
          </label>
          {copyFrom ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Toggle id="cp" label="Copiar participantes" hint="Caricaturas não são copiadas; links novos são gerados" checked={copyParticipants} onChange={setCopyParticipants} />
              <Toggle id="cc" label="Copiar modalidades" checked={copyCategories} onChange={setCopyCategories} />
            </div>
          ) : null}
        </>
      ) : null}
      <Toggle id="act" label="Tornar esta a edição ativa" checked={activate} onChange={setActivate} />
      <button type="submit" className="btn btn-red w-full" disabled={pending}>
        {pending ? 'Criando…' : '✨ Criar edição'}
      </button>
    </form>
  )
}
