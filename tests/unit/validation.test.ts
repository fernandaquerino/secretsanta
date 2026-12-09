import { describe, expect, it } from 'vitest'
import { categorySchema, eventSchema, participantSchema, restrictionSchema, wishlistItemSchema } from '@/lib/validation'

const uuid = '11111111-1111-4111-8111-111111111111'
const uuid2 = '22222222-2222-4222-8222-222222222222'

describe('lista de desejos', () => {
  it('só o nome é obrigatório', () => {
    const r = wishlistItemSchema.safeParse({ name: 'Air fryer' })
    expect(r.success).toBe(true)
    if (r.success) expect(r.data).toMatchObject({ name: 'Air fryer', url: null, approxPrice: null, size: null })
    expect(wishlistItemSchema.safeParse({ name: '   ' }).success).toBe(false)
  })

  it('entende preços brasileiros', () => {
    const p = (v: string) => wishlistItemSchema.parse({ name: 'x', approxPrice: v }).approxPrice
    expect(p('80')).toBe(80)
    expect(p('R$ 1.299,90')).toBe(1299.9)
    expect(p('49,5')).toBe(49.5)
    expect(wishlistItemSchema.safeParse({ name: 'x', approxPrice: 'muito' }).success).toBe(false)
    expect(wishlistItemSchema.safeParse({ name: 'x', approxPrice: '-5' }).success).toBe(false)
  })

  it('normaliza links e bloqueia protocolos perigosos', () => {
    expect(wishlistItemSchema.parse({ name: 'x', url: 'loja.com/item' }).url).toBe('https://loja.com/item')
    expect(wishlistItemSchema.safeParse({ name: 'x', url: 'javascript:alert(1)' }).success).toBe(false)
    expect(wishlistItemSchema.safeParse({ name: 'x', url: 'data:text/html,oi' }).success).toBe(false)
  })
})

describe('participantes, modalidades e restrições', () => {
  it('telefone opcional e normalizado', () => {
    expect(participantSchema.parse({ name: 'Ana', phone: '(11) 91234-5678' }).phone).toBe('5511912345678')
    expect(participantSchema.parse({ name: 'Ana', phone: '' }).phone).toBeNull()
    expect(participantSchema.safeParse({ name: 'Ana', phone: '12' }).success).toBe(false)
  })

  it('faixa de valores coerente', () => {
    expect(categorySchema.safeParse({ name: 'Bem', kind: 'bem', color: 'red', minValue: '100', maxValue: '50' }).success).toBe(false)
    expect(categorySchema.safeParse({ name: 'Bem', kind: 'bem', color: 'red', minValue: '50', maxValue: '100' }).success).toBe(true)
  })

  it('ninguém se restringe a si mesmo', () => {
    expect(restrictionSchema.safeParse({ giverId: uuid, receiverId: uuid }).success).toBe(false)
    expect(restrictionSchema.safeParse({ giverId: uuid, receiverId: uuid2, bidirectional: true }).success).toBe(true)
  })
})

describe('evento', () => {
  const base = {
    name: 'QUERINOEL', edition: '2026', eventDate: '2026-12-25', eventTime: '19:30', mainSlogan: 'a', secondarySlogan: 'b',
    welcomeTitle: 'c', welcomeMessage: 'd', rules: ['x', ''], features: { menu: true, gallery: true, sounds: true, music: false, confetti: true },
    animationSettings: { revealSpeed: 'normal' }, inviteMessage: 'Oi {link}', reminderMessage: 'Lembra {link}',
  }
  it('valida e limpa regras vazias', () => {
    const r = eventSchema.parse(base)
    expect(r.rules).toEqual(['x'])
  })
  it('mensagens precisam do {link}', () => {
    expect(eventSchema.safeParse({ ...base, inviteMessage: 'sem link' }).success).toBe(false)
  })
  it('horário no formato HH:MM', () => {
    expect(eventSchema.safeParse({ ...base, eventTime: '25:00' }).success).toBe(false)
  })
})
