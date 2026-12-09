import { describe, expect, it } from 'vitest'
import { countdown, daysUntil, formatMoney, valueRange, zonedToUtc } from '@/lib/dates'

describe('datas no fuso do evento', () => {
  it('converte 25/12/2026 18:00 em São Paulo (UTC-3) para UTC', () => {
    expect(zonedToUtc('2026-12-25', '18:00', 'America/Sao_Paulo').toISOString()).toBe('2026-12-25T21:00:00.000Z')
    expect(zonedToUtc('2026-12-25', null, 'America/Sao_Paulo').toISOString()).toBe('2026-12-25T03:00:00.000Z')
  })

  it('funciona com fusos com horário de verão', () => {
    expect(zonedToUtc('2026-07-01', '12:00', 'Europe/Lisbon').toISOString()).toBe('2026-07-01T11:00:00.000Z')
  })

  it('contagem regressiva', () => {
    const target = new Date('2026-12-25T21:00:00Z')
    expect(countdown(target, new Date('2026-12-24T20:59:30Z'))).toEqual({ done: false, days: 1, hours: 0, minutes: 0, seconds: 30 })
    expect(countdown(target, new Date('2026-12-26T00:00:00Z')).done).toBe(true)
  })

  it('dias até o evento no calendário local', () => {
    expect(daysUntil('2026-12-25', 'America/Sao_Paulo', new Date('2026-12-08T15:00:00Z'))).toBe(17)
    // 23h em SP no dia 24 ainda é "falta 1 dia", mesmo já sendo dia 25 em UTC
    expect(daysUntil('2026-12-25', 'America/Sao_Paulo', new Date('2026-12-25T02:00:00Z'))).toBe(1)
  })
})

describe('valores', () => {
  it('formata faixas em reais', () => {
    expect(formatMoney(50).replace(/\s/g, ' ')).toBe('R$ 50')
    expect(valueRange(50, 100)?.replace(/\s/g, ' ')).toBe('R$ 50 a R$ 100')
    expect(valueRange(null, 30)?.replace(/\s/g, ' ')).toBe('até R$ 30')
    expect(valueRange(null, null)).toBeNull()
  })
})
