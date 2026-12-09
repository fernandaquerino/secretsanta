import { describe, expect, it } from 'vitest'
import { DEFAULT_INVITE_PHRASES, GIF_TEXT_MAX, REVEAL_PHRASES, fillGifText, gifFilename, resolvePhrases } from '@/gif/texts'
import { gifSettingsSchema, participantGifSchema } from '@/lib/validation'

const vars = { nome: 'Josefina Querino', apelido: 'Tia Fifi', edicao: '2026' }

describe('frases dos GIFs', () => {
  it('preenche só variáveis permitidas e remove qualquer outra', () => {
    expect(fillGifText('ATENÇÃO, {apelido}!', vars)).toBe('ATENÇÃO, Tia Fifi!')
    expect(fillGifText('{nome} · {edicao}', vars)).toBe('Josefina Querino · 2026')
    expect(fillGifText('Você tirou {sorteado}!', vars)).toBe('Você tirou !')
  })

  it('limita o tamanho', () => {
    expect(fillGifText('x'.repeat(200), vars)).toHaveLength(GIF_TEXT_MAX)
  })

  it('precedência: participante > evento > padrão', () => {
    expect(resolvePhrases(null, { gifHeadline: null, gifKicker: null })).toEqual(DEFAULT_INVITE_PHRASES)
    expect(resolvePhrases({ headline: 'E', kicker: 'K' }, { gifHeadline: null, gifKicker: null })).toEqual({ headline: 'E', kicker: 'K' })
    expect(resolvePhrases({ headline: 'E', kicker: 'K' }, { gifHeadline: 'P', gifKicker: null })).toEqual({ headline: 'P', kicker: 'K' })
  })

  it('convite padrão não fala do sorteado; a revelação é separada', () => {
    const invite = JSON.stringify(DEFAULT_INVITE_PHRASES)
    expect(invite).not.toMatch(/tirou|sorteado é|amigo secreto é/i)
    expect(REVEAL_PHRASES.headline).toMatch(/AMIGO SECRETO/)
  })

  it('nome de arquivo com o nome do participante, sem acentos', () => {
    expect(gifFilename('2026', 'Tia Fifi')).toBe('querinoel-2026-tia-fifi.gif')
    expect(gifFilename('2026', 'Vó Cotinha')).toBe('querinoel-2026-vo-cotinha.gif')
    expect(gifFilename('2026', 'amigo-secreto', 'Amigo da Onça')).toBe('querinoel-2026-amigo-secreto-amigo-da-onca.gif')
  })

  it('validação bloqueia variáveis desconhecidas', () => {
    expect(gifSettingsSchema.safeParse({ headline: 'Oi {apelido}', kicker: 'Feliz {edicao}' }).success).toBe(true)
    expect(gifSettingsSchema.safeParse({ headline: 'Você tirou {receiver}', kicker: 'x' }).success).toBe(false)
    expect(participantGifSchema.parse({ headline: '', kicker: '  ' })).toEqual({ headline: null, kicker: null })
  })
})
