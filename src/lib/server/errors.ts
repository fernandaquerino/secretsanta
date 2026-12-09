import 'server-only'
import type { ActionResult } from '@/lib/types'

/** Erro com mensagem segura para mostrar ao usuário. */
export class AppError extends Error {
  constructor(
    public readonly code: string,
    public readonly userMessage: string,
    public readonly status = 400,
  ) {
    super(code)
  }
}

const DB_MESSAGES: Record<string, string> = {
  CATEGORY_LOCKED: 'Essa modalidade já foi sorteada e está trancada. Cancele o sorteio para mexer nela.',
  DRAW_CONFLICT: 'Alguém mexeu no sorteio ao mesmo tempo (outra aba?). Recarregue a página e tente de novo.',
  ALREADY_REVEALED: 'Alguém já abriu o presente! Confirme o alerta para refazer mesmo assim.',
  INVALID_ASSIGNMENT_SET: 'Sorteio inválido: a lista de participantes mudou. Recarregue e tente de novo.',
  NOT_ENOUGH_PARTICIPANTS: 'Precisa de pelo menos 2 pessoas na modalidade.',
  RESTRICTION_VIOLATION: 'O sorteio violou uma restrição (isso não devia acontecer). Tente de novo.',
  RECIPROCAL_VIOLATION: 'O sorteio gerou par recíproco proibido. Tente de novo.',
  CROSS_CATEGORY_REPEAT: 'O sorteio repetiu alguém de outra modalidade. Tente de novo.',
  NO_ASSIGNMENT: 'Ainda não tem sorteio pra você nessa modalidade. Segura a ansiedade!',
  CATEGORY_NOT_FOUND: 'Modalidade não encontrada.',
  PARTICIPANT_NOT_FOUND: 'Participante não encontrado.',
  EVENT_NOT_FOUND: 'Edição não encontrada.',
}

/** Converte erros do PostgREST/Postgres (raise exception 'CODE') em AppError. */
export function fromDbError(err: { message?: string; code?: string; details?: string } | null | undefined): AppError {
  const msg = err?.message ?? ''
  for (const code of Object.keys(DB_MESSAGES)) {
    if (msg.includes(code)) return new AppError(code, DB_MESSAGES[code]!)
  }
  if (err?.code === '23505') return new AppError('DUPLICATE', 'Já existe um cadastro igual a esse.')
  if (err?.code === '23503') return new AppError('FK', 'Esse item está ligado a outros dados e não pode ser removido agora.')
  if (err?.code === '23514') return new AppError('CHECK', 'Algum campo está fora do formato permitido.')
  console.error('[querinoel] erro de banco', { code: err?.code, message: msg })
  return new AppError('DB', 'Deu ruim no banco de dados. Tenta de novo daqui a pouco.', 500)
}

/** Garante sucesso de uma chamada supabase-js ou lança AppError. */
export function must<T>(res: { data: T; error: { message?: string; code?: string } | null }): NonNullable<T> {
  if (res.error) throw fromDbError(res.error)
  return res.data as NonNullable<T>
}

/** Envolve o corpo de uma Server Action, transformando exceções em ActionResult. */
export async function action<T>(fn: () => Promise<T>, message?: string): Promise<ActionResult<T>> {
  try {
    const data = await fn()
    return { ok: true, data, message }
  } catch (e) {
    if (e instanceof AppError) return { ok: false, error: e.userMessage, code: e.code }
    // redirect()/notFound() do Next precisam continuar propagando
    if (e && typeof e === 'object' && 'digest' in e) throw e
    console.error('[querinoel] erro inesperado', e)
    return { ok: false, error: 'Algo deu errado. O duende responsável já foi advertido.' }
  }
}
