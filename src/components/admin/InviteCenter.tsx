'use client'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { setInviteSent } from '@/app/admin/actions/invitations'
import { normalizePhone } from '@/lib/whatsapp'
import { useToast } from '@/components/ui/Toast'
import { InviteSharePanel } from './InviteSharePanel'

interface Row {
  id: string
  name: string
  nickname: string | null
  phone: string | null
  hasLink: boolean
  /** caricatura DO PRÓPRIO destinatário — nunca o resultado do sorteio */
  caricatureUrl: string | null
  gifUrl: string | null
  status: 'pending' | 'sent'
  sentAt: string | null
  reminders: number
  wishlistCount: number
}

type Filter = 'all' | 'pending' | 'sent' | 'nolist'

export function InviteCenter(props: { edition: string; dateLabel: string; inviteTemplate: string; reminderTemplate: string; people: Row[] }) {
  const [filter, setFilter] = useState<Filter>('all')
  const list = props.people.filter((p) =>
    filter === 'pending' ? p.status === 'pending' : filter === 'sent' ? p.status === 'sent' : filter === 'nolist' ? p.wishlistCount === 0 : true,
  )
  const counts = {
    all: props.people.length,
    pending: props.people.filter((p) => p.status === 'pending').length,
    sent: props.people.filter((p) => p.status === 'sent').length,
    nolist: props.people.filter((p) => p.wishlistCount === 0).length,
  }
  return (
    <div className="space-y-5">
      <div role="tablist" aria-label="Filtrar" className="flex flex-wrap gap-2">
        {(
          [
            ['all', 'Todos'],
            ['pending', 'Pendentes'],
            ['sent', 'Enviados'],
            ['nolist', 'Sem lista (lembrete!)'],
          ] as const
        ).map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={filter === k} className={`btn btn-sm ${filter === k ? 'btn-red' : 'btn-cream'}`} onClick={() => setFilter(k)}>
            {l} ({counts[k]})
          </button>
        ))}
      </div>
      <ul className="grid gap-5 lg:grid-cols-2">
        {list.map((p) => (
          <InviteCard key={p.id} row={p} {...props} />
        ))}
      </ul>
    </div>
  )
}

function InviteCard({ row, edition, dateLabel, inviteTemplate, reminderTemplate }: { row: Row; edition: string; dateLabel: string; inviteTemplate: string; reminderTemplate: string }) {
  const name = row.nickname || row.name
  const phone = normalizePhone(row.phone)
  const [pending, start] = useTransition()
  const toast = useToast()
  const router = useRouter()

  return (
    <li className="card flex flex-col gap-4 p-4">
      <div className="flex items-start gap-4">
        {row.gifUrl || row.caricatureUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={(row.gifUrl ?? row.caricatureUrl)!} alt={`Caricatura de ${name}`} className="h-28 w-28 shrink-0 rotate-[-2deg] rounded-2xl border-4 border-white object-cover shadow-[0_0_0_3px_#2A1A14,4px_6px_0_0_#2A1A14]" />
        ) : (
          <div className="flex h-28 w-28 shrink-0 items-center justify-center rounded-2xl border-[3px] border-dashed border-tinta/50 text-center text-sm font-semibold">🎅<br />sem caricatura</div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate font-round text-2xl font-bold">{name}</p>
          <p className="text-base">{phone ? `📱 +${phone}` : '📵 Sem telefone (você escolhe o contato no WhatsApp)'}</p>
          <p className="mt-1 flex flex-wrap gap-2 text-sm font-bold">
            <span className={`rounded-full border-2 border-tinta px-2 ${row.status === 'sent' ? 'bg-alegre text-white' : 'bg-creme'}`}>
              {row.status === 'sent' ? `✅ Enviado${row.sentAt ? ` ${new Date(row.sentAt).toLocaleDateString('pt-BR')}` : ''}` : '📭 Pendente'}
            </span>
            {row.reminders ? <span className="rounded-full border-2 border-tinta bg-dourado px-2">⏰ {row.reminders} lembrete(s)</span> : null}
            <span className="rounded-full border-2 border-tinta bg-white px-2">{row.wishlistCount ? `📝 ${row.wishlistCount}` : '📝 sem lista'}</span>
          </p>
        </div>
      </div>

      <InviteSharePanel target={row} texts={{ edition, dateLabel, inviteTemplate, reminderTemplate }} />

      <label className="flex cursor-pointer items-center gap-3 rounded-xl border-[3px] border-tinta bg-white p-3 font-round text-lg font-bold">
        <input
          type="checkbox"
          className="h-6 w-6 accent-alegre"
          checked={row.status === 'sent'}
          disabled={pending}
          onChange={(e) => start(async () => { const r = await setInviteSent(row.id, e.target.checked); toast(r.ok ? r.message ?? 'Ok' : r.error, r.ok ? 'success' : 'error'); router.refresh() })}
        />
        Marcar convite como enviado (manual)
      </label>
    </li>
  )
}

