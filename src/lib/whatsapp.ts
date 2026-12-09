/** Distribuição de convites pelo WhatsApp SEM API paga (wa.me + Web Share). */

export interface MessageVars {
  nome: string
  apelido: string
  link: string
  edicao: string
  data?: string
}

/** Substitui {variaveis} na mensagem configurada pelo admin. */
export function fillTemplate(template: string, vars: MessageVars): string {
  return template.replace(/\{(\w+)\}/g, (m, key: string) => {
    const v = (vars as unknown as Record<string, string | undefined>)[key]
    return v === undefined ? m : v
  })
}

/** Normaliza telefone brasileiro para o formato do wa.me (só dígitos, com DDI). */
export function normalizePhone(raw: string | null | undefined): string | null {
  if (!raw) return null
  let digits = raw.replace(/\D/g, '')
  if (digits.startsWith('00')) digits = digits.slice(2)
  if (digits.length === 10 || digits.length === 11) digits = `55${digits}` // DDD + número
  if (digits.length < 12 || digits.length > 15) return null
  return digits
}

/** Link wa.me. Sem telefone, abre o seletor de contatos do WhatsApp. */
export function waLink(phone: string | null, message: string): string {
  const text = encodeURIComponent(message)
  return phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`
}

export type ShareOutcome = 'shared-with-file' | 'shared-text' | 'cancelled' | 'fallback'

export interface ShareEnv {
  share?: (data: ShareData) => Promise<void>
  canShare?: (data: ShareData) => boolean
}

/**
 * Tenta compartilhar arquivo + texto pela folha nativa. Não assume que
 * arquivo+texto funciona em todo lugar: tenta em camadas e devolve o que
 * aconteceu para a UI oferecer o fallback (salvar arquivo, copiar, abrir wa.me).
 * IMPORTANTE: nada aqui marca o convite como entregue.
 */
export async function shareInvite(nav: ShareEnv, opts: { file?: File | null; text: string; title?: string }): Promise<ShareOutcome> {
  if (!nav.share) return 'fallback'
  const attempts: ShareData[] = []
  if (opts.file) {
    attempts.push({ files: [opts.file], text: opts.text, title: opts.title })
    attempts.push({ files: [opts.file] })
  }
  attempts.push({ text: opts.text, title: opts.title })

  for (const data of attempts) {
    if (data.files && !(nav.canShare?.(data) ?? false)) continue
    try {
      await nav.share(data)
      return data.files ? 'shared-with-file' : 'shared-text'
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return 'cancelled'
      // NotAllowedError/TypeError: tenta a próxima camada
    }
  }
  return 'fallback'
}
