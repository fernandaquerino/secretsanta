import { describe, expect, it } from 'vitest'
import { DEFAULT_PHRASES, phrasePool, pick } from '@/lib/phrases'

describe('frases engraçadas', () => {
  it('inclui as frases do briefing', () => {
    expect(DEFAULT_PHRASES.reveal).toContain('Meus pêsames ao seu cartão de crédito.')
    expect(DEFAULT_PHRASES.suspense).toContain('EITA, LÁ VEM BOMBA!')
    expect(DEFAULT_PHRASES.wishlist_saved[0]).toBe('Cartinha enviada! Agora é torcer pra não ganhar uma meia.')
    expect(DEFAULT_PHRASES.empty_wishlist[0]).toBe('O bonito ainda não decidiu o que quer ganhar. Volte mais tarde!')
  })

  it('mistura as do admin (só habilitadas) com as padrão', () => {
    const pool = phrasePool('reveal', [
      { kind: 'reveal', text: 'Tio Zé manda lembranças', enabled: true },
      { kind: 'reveal', text: 'desligada', enabled: false },
      { kind: 'menu', text: 'outra categoria', enabled: true },
    ])
    expect(pool[0]).toBe('Tio Zé manda lembranças')
    expect(pool).not.toContain('desligada')
    expect(pool).not.toContain('outra categoria')
    expect(pool.length).toBe(DEFAULT_PHRASES.reveal.length + 1)
  })

  it('pick usa o rng informado', () => {
    expect(pick(['a', 'b', 'c'], () => 0.99)).toBe('c')
  })
})
