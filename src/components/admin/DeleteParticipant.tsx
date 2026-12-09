'use client'
import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { deleteParticipant } from '@/app/admin/actions/participants'
import { useConfirm } from '@/components/ui/ConfirmDialog'
import { useToast } from '@/components/ui/Toast'

export function DeleteParticipant({ participantId, name, locked }: { participantId: string; name: string; locked: boolean }) {
  const [pending, start] = useTransition()
  const confirm = useConfirm()
  const toast = useToast()
  const router = useRouter()
  if (locked) return <p className="mt-2 text-lg">🔒 {name} já está num sorteio. Para remover, cancele o sorteio das modalidades dela primeiro.</p>
  return (
    <button
      type="button"
      className="btn btn-red mt-3"
      disabled={pending}
      onClick={async () => {
        const ok = await confirm({ title: `Remover ${name}?`, body: <p>Apaga fotos, lista de desejos e link. Não tem volta.</p>, confirmLabel: 'Remover', tone: 'danger', typeToConfirm: 'REMOVER' })
        if (!ok) return
        start(async () => {
          const r = await deleteParticipant(participantId)
          toast(r.ok ? r.message ?? 'Removido' : r.error, r.ok ? 'success' : 'error')
          if (r.ok) router.push('/admin/envolvidos')
        })
      }}
    >
      🗑️ Remover {name}
    </button>
  )
}
