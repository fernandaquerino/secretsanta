/**
 * Frases dos GIFs. Só existem variáveis "inofensivas": {nome}, {apelido},
 * {edicao}. Não há variável de sorteio — um convite nunca pode revelar nada.
 */
export const GIF_TEXT_MAX = 60

export interface GifPhrases {
  headline: string
  kicker: string
}

export const DEFAULT_INVITE_PHRASES: GifPhrases = {
  headline: 'ATENÇÃO, {apelido}!',
  kicker: 'Seu amigo secreto foi sorteado!',
}

export const REVEAL_PHRASES: GifPhrases = {
  headline: 'MEU AMIGO SECRETO É…',
  kicker: 'Bico calado até o dia 25!',
}

export interface GifVars {
  nome: string
  apelido: string
  edicao: string
}

const ALLOWED = new Set(['nome', 'apelido', 'edicao'])

/** Preenche variáveis permitidas; qualquer outra {coisa} é removida. */
export function fillGifText(template: string, vars: GifVars): string {
  return template
    .replace(/\{(\w+)\}/g, (_, key: string) => (ALLOWED.has(key) ? vars[key as keyof GifVars] : ''))
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, GIF_TEXT_MAX)
}

/** Frases efetivas: personalizada do participante > padrão do evento > padrão do sistema. */
export function resolvePhrases(
  event: Partial<GifPhrases> | null | undefined,
  participant: { gifHeadline: string | null; gifKicker: string | null },
): GifPhrases {
  return {
    headline: participant.gifHeadline || event?.headline || DEFAULT_INVITE_PHRASES.headline,
    kicker: participant.gifKicker || event?.kicker || DEFAULT_INVITE_PHRASES.kicker,
  }
}

/** Nome de arquivo amigável: querinoel-2026-tia-fifi.gif */
export function gifFilename(edition: string, name: string, suffix = ''): string {
  const slug = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^\w]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase()
  return ['querinoel', slug(edition), slug(name), suffix && slug(suffix)].filter(Boolean).join('-') + '.gif'
}
