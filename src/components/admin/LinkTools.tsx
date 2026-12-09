'use client'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { getParticipantLink, regenerateParticipantLink, revokeParticipantLink } from '@/app/admin/actions/participants'
import { copyText } from '@/lib/client/clipboard'
import { useToast } from '@/components/ui/Toast'
import { useConfirm } from '@/components/ui/ConfirmDialog'

export function LinkTools({ participantId, name, hasLink, lastUsed }: { participantId: string; name: string; hasLink: boolean; lastUsed: string | null }) {
  const [shown, setShown] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const toast = useToast()
  const confirm = useConfirm()
  const router = useRouter()

  const copy = () =>
    start(async () => {
      const r = await getParticipantLink(participantId)
      if (!r.ok) return toast(r.error, 'error')
      if (!r.data.link) return toast('Sem link ativo. Gere um novo.', 'error')
      setShown(r.data.link)
      toast((await copyText(r.data.link)) ? 'Link copiado! 📋' : 'Copie o link abaixo.', 'info')
    })

  const regenerate = async () => {
    const ok = await confirm({
      title: 'Gerar link novo?',
      body: <p>O link atual de {name} vai parar de funcionar imediatamente. Você vai precisar mandar o novo pelo WhatsApp.</p>,
      confirmLabel: 'Gerar novo link',
      tone: 'danger',
    })
    if (!ok) return
    start(async () => {
      const r = await regenerateParticipantLink(participantId)
      if (!r.ok) return toast(r.error, 'error')
      setShown(r.data.link)
      await copyText(r.data.link)
      toast('Link novo gerado e copiado!')
      router.refresh()
    })
  }

  const revoke = async () => {
    const ok = await confirm({ title: 'Revogar link?', body: <p>{name} não vai conseguir entrar até você gerar um novo link.</p>, confirmLabel: 'Revogar', tone: 'danger' })
    if (!ok) return
    start(async () => {
      const r = await revokeParticipantLink(participantId)
      toast(r.ok ? r.message ?? 'Revogado' : r.error, r.ok ? 'success' : 'error')
      setShown(null)
      router.refresh()
    })
  }

  return (
    <div className="mt-4 space-y-3">
      <p className="font-round font-semibold">
        {hasLink ? `🟢 Link ativo${lastUsed ? ` · último acesso ${new Date(lastUsed).toLocaleString('pt-BR')}` : ' · ainda não foi aberto'}` : '⛔ Sem link ativo'}
      </p>
      <div className="flex flex-wrap gap-3">
        {hasLink ? (
          <button type="button" className="btn btn-gold" onClick={copy} disabled={pending}>
            📋 Copiar link
          </button>
        ) : null}
        <button type="button" className="btn btn-pine" onClick={regenerate} disabled={pending}>
          🔁 {hasLink ? 'Gerar link novo' : 'Gerar link'}
        </button>
        {hasLink ? (
          <button type="button" className="btn btn-cream" onClick={revoke} disabled={pending}>
            ⛔ Revogar
          </button>
        ) : null}
      </div>
      {shown ? (
        <p className="break-all rounded-xl border-[3px] border-dashed border-tinta bg-white p-3 font-mono text-sm" aria-label="Link individual">
          {shown}
        </p>
      ) : null}
      <p className="text-sm text-tinta/70">⚠️ Abrir o link de alguém mostra o sorteio dessa pessoa. Se você também participa… melhor não espiar.</p>
    </div>
  )
}
