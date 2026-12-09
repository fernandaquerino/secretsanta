'use client'
import { useState, useTransition } from 'react'
import { saveAttendance } from '@/app/eu/actions'
import { useToast } from '@/components/ui/Toast'
import { celebrate } from '@/lib/client/celebrate'

type Status = 'yes' | 'no' | 'maybe'
const OPTIONS: Array<{ v: Status; label: string; cls: string }> = [
  { v: 'yes', label: '🙋 Vou!', cls: 'btn-green' },
  { v: 'maybe', label: '🤔 Talvez', cls: 'btn-gold' },
  { v: 'no', label: '😢 Não vou', cls: 'btn-cream' },
]

export function AttendanceForm({ initial }: { initial: { status: Status; companions: number; note: string | null } | null }) {
  const [status, setStatus] = useState<Status | null>(initial?.status ?? null)
  const [companions, setCompanions] = useState(initial?.companions ?? 0)
  const [note, setNote] = useState(initial?.note ?? '')
  const [pending, start] = useTransition()
  const toast = useToast()

  const save = (s: Status, c = companions) => {
    setStatus(s)
    start(async () => {
      const res = await saveAttendance({ status: s, companions: c, note })
      toast(res.ok ? res.message ?? 'Salvo!' : res.error, res.ok ? 'success' : 'error')
      if (res.ok && s === 'yes' && status !== 'yes') void celebrate('big')
    })
  }

  return (
    <div className="mt-4 space-y-4">
      <div role="radiogroup" aria-label="Confirmação de presença" className="grid gap-3 sm:grid-cols-3">
        {OPTIONS.map((o) => (
          <button
            key={o.v}
            type="button"
            role="radio"
            aria-checked={status === o.v}
            disabled={pending}
            onClick={() => save(o.v)}
            className={`btn btn-xl ${o.cls} ${status === o.v ? 'ring-4 ring-tinta ring-offset-2 ring-offset-creme' : 'opacity-80'}`}
          >
            {o.label}
          </button>
        ))}
      </div>
      {status === 'yes' ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-round text-lg font-bold">Vai levar mais alguém?</span>
          <div className="flex items-center gap-2">
            <button type="button" className="btn btn-sm btn-cream" aria-label="Menos um acompanhante" disabled={companions === 0 || pending} onClick={() => { const c = Math.max(0, companions - 1); setCompanions(c); save('yes', c) }}>
              −
            </button>
            <span className="w-10 text-center font-display text-3xl" aria-live="polite">{companions}</span>
            <button type="button" className="btn btn-sm btn-cream" aria-label="Mais um acompanhante" disabled={companions >= 20 || pending} onClick={() => { const c = Math.min(20, companions + 1); setCompanions(c); save('yes', c) }}>
              +
            </button>
          </div>
        </div>
      ) : null}
      {status ? (
        <label className="block">
          <span className="field-label">Recadinho (opcional)</span>
          <input className="field" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => status && note !== (initial?.note ?? '') && save(status)} placeholder="Ex.: chego atrasado, mas chego com farofa" />
        </label>
      ) : null}
    </div>
  )
}
