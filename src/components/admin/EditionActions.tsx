'use client'
import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { activateEdition, deleteEdition, switchEdition } from '@/app/admin/actions/event'
import { useConfirm } from '@/components/ui/ConfirmDialog'
import { useToast } from '@/components/ui/Toast'

export function EditionActions({ id, label, active, managing }: { id: string; label: string; active: boolean; managing: boolean }) {
  const [pending, start] = useTransition()
  const confirm = useConfirm()
  const toast = useToast()
  const router = useRouter()
  const run = (p: () => Promise<{ ok: boolean; error?: string; message?: string }>) =>
    start(async () => {
      const r = await p()
      toast(r.ok ? r.message ?? 'Feito!' : r.error ?? 'Erro', r.ok ? 'success' : 'error')
      router.refresh()
    })
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {!managing ? (
        <button type="button" className="btn btn-sm btn-gold" disabled={pending} onClick={() => run(() => switchEdition(id))}>
          🛠️ Gerenciar
        </button>
      ) : null}
      {!active ? (
        <button
          type="button"
          className="btn btn-sm btn-green"
          disabled={pending}
          onClick={async () => {
            if (await confirm({ title: `Ativar ${label}?`, body: <p>Links de participantes de outras edições continuam funcionando, mas esta passa a ser a edição principal.</p>, confirmLabel: 'Ativar' }))
              run(() => activateEdition(id))
          }}
        >
          🟢 Ativar
        </button>
      ) : null}
      {!active ? (
        <button
          type="button"
          className="btn btn-sm btn-cream"
          disabled={pending}
          onClick={async () => {
            if (await confirm({ title: `Apagar ${label}?`, body: <p>Apaga participantes, sorteios, listas e tudo mais desta edição. Sem volta!</p>, confirmLabel: 'Apagar tudo', tone: 'danger', typeToConfirm: 'APAGAR' }))
              run(() => deleteEdition(id))
          }}
        >
          🗑️ Apagar
        </button>
      ) : null}
    </div>
  )
}
