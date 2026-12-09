import { describe, expect, it } from 'vitest'
import { randomBytes } from 'node:crypto'
import { decryptToken, encryptToken, generateToken, hashToken, hashesEqual, isWellFormedToken, participantLink } from '@/lib/tokens'

const pepper = randomBytes(32)
const key = randomBytes(32)
const pid = '11111111-1111-4111-8111-111111111111'

describe('tokens individuais', () => {
  it('são aleatórios, longos e url-safe', () => {
    const set = new Set(Array.from({ length: 500 }, generateToken))
    expect(set.size).toBe(500)
    for (const t of set) {
      expect(isWellFormedToken(t)).toBe(true)
      expect(t).toMatch(/^[A-Za-z0-9_-]{43}$/)
    }
  })

  it('rejeita tokens malformados', () => {
    for (const t of ['', 'abc', 'x'.repeat(44), '../../etc/passwd', null, 42, 'a b'.repeat(15)]) expect(isWellFormedToken(t)).toBe(false)
  })

  it('hash é determinístico, depende do pepper e não contém o token', () => {
    const t = generateToken()
    const h = hashToken(t, pepper)
    expect(h).toMatch(/^[0-9a-f]{64}$/)
    expect(hashToken(t, pepper)).toBe(h)
    expect(hashToken(t, randomBytes(32))).not.toBe(h)
    expect(h).not.toContain(t)
    expect(hashesEqual(h, hashToken(t, pepper))).toBe(true)
    expect(hashesEqual(h, hashToken(generateToken(), pepper))).toBe(false)
  })

  it('criptografia autenticada permite recuperar o link', () => {
    const t = generateToken()
    const c = encryptToken(t, key, pid)
    expect(c).not.toContain(t)
    expect(c.startsWith('v1.')).toBe(true)
    expect(decryptToken(c, key, pid)).toBe(t)
    // IV aleatório: cifra diferente a cada vez
    expect(encryptToken(t, key, pid)).not.toBe(c)
  })

  it('detecta adulteração, chave errada e troca de participante', () => {
    const t = generateToken()
    const c = encryptToken(t, key, pid)
    const parts = c.split('.')
    const tampered = [parts[0], parts[1], parts[2], Buffer.from('lixo').toString('base64url')].join('.')
    expect(() => decryptToken(tampered, key, pid)).toThrow()
    expect(() => decryptToken(c, randomBytes(32), pid)).toThrow()
    expect(() => decryptToken(c, key, '22222222-2222-4222-8222-222222222222')).toThrow()
    expect(() => decryptToken('v0.a.b.c', key, pid)).toThrow()
  })

  it('monta o link sem barras duplicadas', () => {
    expect(participantLink('https://querinoel.app/', 'abc')).toBe('https://querinoel.app/p/abc')
  })
})
