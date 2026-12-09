'use client'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { getParticipantLink } from '@/app/admin/actions/participants'
import { registerReminder } from '@/app/admin/actions/invitations'
import { copyText, downloadBlob } from '@/lib/client/clipboard'
import { fillTemplate, normalizePhone, shareInvite, waLink } from '@/lib/whatsapp'
import { useToast } from '@/components/ui/Toast'

export interface ShareTarget {
  id: string
  name: string
  nickname: string | null
  phone: string | null
  hasLink: boolean
  /** GIF de convite (só a própria caricatura + o próprio nome) */
  gifUrl: string | null
  /** caricatura do PRÓPRIO destinatário — nunca o resultado do sorteio */
  caricatureUrl: string | null
}

export interface ShareTexts {
  edition: string
  dateLabel: string
  inviteTemplate: string
  reminderTemplate: string
}

const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase()

/**
 * Envio do convite pelo WhatsApp SEM API paga.
 * Prepara link + arquivo ANTES (o iOS exige que o compartilhamento aconteça
 * direto no toque). Tenta a folha nativa (Web Share API); se não der, salva
 * o arquivo, copia a mensagem e abre o WhatsApp com tudo preenchido.
 * Nada aqui marca o convite como enviado.
 */
export function InviteSharePanel({ target, texts, compact = false }: { target: ShareTarget; texts: ShareTexts; compact?: boolean }) {
  const name = target.nickname || target.name
  const phone = normalizePhone(target.phone)
  const [prepared, setPrepared] = useState<{ link: string; file: File | null; isGif: boolean } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const toast = useToast()
  const router = useRouter()

  const vars = (link: string) => ({ nome: target.name, apelido: name, link, edicao: texts.edition, data: texts.dateLabel })
  const inviteText = prepared ? fillTemplate(texts.inviteTemplate, vars(prepared.link)) : ''
  const reminderText = prepared ? fillTemplate(texts.reminderTemplate, vars(prepared.link)) : ''
  const what = prepared?.isGif ? 'GIF' : 'caricatura'

  const prepare = async () => {
    setBusy('Preparando…')
    try {
      const r = await getParticipantLink(target.id)
      if (!r.ok) throw new Error(r.error)
      if (!r.data.link) throw new Error('Sem link ativo. Gere um em “Os Envolvidos”.')
      let file: File | null = null
      const src = target.gifUrl ?? target.caricatureUrl
      if (src) {
        const res = await fetch(src, { cache: 'no-store' })
        if (res.ok) {
          const blob = await res.blob()
          const ext = blob.type === 'image/gif' ? 'gif' : blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg'
          file = new File([blob], `querinoel-${slug(texts.edition)}-${slug(name)}.${ext}`, { type: blob.type || 'image/jpeg' })
        }
      }
      setPrepared({ link: r.data.link, file, isGif: !!target.gifUrl && file?.type === 'image/gif' })
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Falhou', 'error')
    } finally {
      setBusy(null)
    }
  }

  const copy = async (text: string, label: string) => toast((await copyText(text)) ? `${label} copiado! 📋` : 'Não consegui copiar. Selecione e copie manualmente.', 'info')

  const share = async () => {
    if (!prepared) return
    // copia antes: alguns apps aceitam só o arquivo e descartam a legenda
    void copyText(inviteText)
    const out = await shareInvite(navigator, { file: prepared.file, text: inviteText, title: 'QUERINOEL' })
    if (out === 'shared-with-file') toast('Compartilhado! Confira se a mensagem foi junto (ela também está copiada). Depois marque como enviado.', 'info')
    else if (out === 'shared-text') toast(`Mensagem compartilhada. Envie o ${what} separado se quiser.`, 'info')
    else if (out === 'fallback') {
      if (prepared.file) downloadBlob(prepared.file, prepared.file.name)
      window.open(waLink(phone, inviteText), '_blank', 'noopener,noreferrer')
      toast(`Seu aparelho não compartilha arquivos por aqui: salvei o ${what}, copiei a mensagem e abri o WhatsApp. É só anexar!`, 'info')
    }
  }

  if (!target.hasLink) return <p className="rounded-xl bg-natal/10 p-3 font-semibold text-natal">Sem link ativo — gere um na página da pessoa.</p>

  return (
    <div className="space-y-3">
      {busy ? (
        <p className="rounded-xl bg-dourado p-2 text-center font-round font-bold" aria-live="polite">
          {busy}
        </p>
      ) : null}
      {!prepared ? (
        <button type="button" className="btn btn-red w-full" disabled={!!busy} onClick={prepare}>
          📲 Preparar convite
        </button>
      ) : (
        <>
          <details className="rounded-xl border-2 border-tinta/30 bg-creme p-3">
            <summary className="cursor-pointer font-round font-semibold">👀 Ver mensagem</summary>
            <p className="mt-2 whitespace-pre-line text-base">{inviteText}</p>
          </details>
          <div className="grid gap-2 sm:grid-cols-2">
            <button type="button" className="btn btn-gold sm:col-span-2" onClick={share}>
              📤 Compartilhar {what} + mensagem
            </button>
            <a href={waLink(phone, inviteText)} target="_blank" rel="noopener noreferrer" className="btn btn-green">
              💬 Abrir WhatsApp
            </a>
            {prepared.file ? (
              <button type="button" className="btn btn-white" onClick={() => downloadBlob(prepared.file!, prepared.file!.name)}>
                💾 Salvar {what}
              </button>
            ) : null}
            <button type="button" className="btn btn-cream" onClick={() => copy(inviteText, 'Mensagem')}>
              📋 Copiar mensagem
            </button>
            <button type="button" className="btn btn-cream" onClick={() => copy(prepared.link, 'Link')}>
              🔗 Copiar link
            </button>
          </div>
          {!compact ? (
            <div className="grid gap-2 border-t-2 border-dashed border-tinta/30 pt-3 sm:grid-cols-2">
              <a href={waLink(phone, reminderText)} target="_blank" rel="noopener noreferrer" className="btn btn-pine" onClick={() => toast('Depois de enviar, toque em “Registrar lembrete”.', 'info')}>
                ⏰ Enviar lembrete
              </a>
              <button
                type="button"
                className="btn btn-cream"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const r = await registerReminder(target.id)
                    toast(r.ok ? r.message ?? 'Ok' : r.error, r.ok ? 'success' : 'error')
                    router.refresh()
                  })
                }
              >
                ✍️ Registrar lembrete
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  )
}
