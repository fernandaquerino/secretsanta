import { describe, expect, it, vi } from 'vitest'
import { fillTemplate, normalizePhone, shareInvite, waLink } from '@/lib/whatsapp'

describe('mensagens', () => {
  it('preenche variáveis e preserva desconhecidas', () => {
    expect(fillTemplate('Oi {apelido}! {link} {x}', { nome: 'Maria', apelido: 'Mari', link: 'https://l', edicao: '2026' })).toBe('Oi Mari! https://l {x}')
  })
})

describe('telefones e wa.me', () => {
  it('normaliza números brasileiros', () => {
    expect(normalizePhone('(11) 91234-5678')).toBe('5511912345678')
    expect(normalizePhone('11 3456-7890')).toBe('551134567890')
    expect(normalizePhone('+55 21 99876-5432')).toBe('5521998765432')
    expect(normalizePhone('0055 21 99876-5432')).toBe('5521998765432')
    expect(normalizePhone('123')).toBeNull()
    expect(normalizePhone(null)).toBeNull()
  })

  it('gera links wa.me com texto codificado', () => {
    expect(waLink('5511912345678', 'Olá & tchau')).toBe('https://wa.me/5511912345678?text=Ol%C3%A1%20%26%20tchau')
    expect(waLink(null, 'oi')).toBe('https://wa.me/?text=oi')
  })
})

describe('compartilhamento com fallback em camadas', () => {
  const file = new File([new Uint8Array([1])], 'convite.gif', { type: 'image/gif' })

  it('sem Web Share API => fallback', async () => {
    expect(await shareInvite({}, { file, text: 'oi' })).toBe('fallback')
  })

  it('arquivo + texto quando suportado', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    expect(await shareInvite({ share, canShare: () => true }, { file, text: 'oi' })).toBe('shared-with-file')
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ files: [file], text: 'oi' }))
  })

  it('não assume que arquivo+texto funciona: tenta só arquivo, depois só texto', async () => {
    const share = vi.fn().mockRejectedValueOnce(Object.assign(new Error('x'), { name: 'NotAllowedError' })).mockResolvedValue(undefined)
    expect(await shareInvite({ share, canShare: () => true }, { file, text: 'oi' })).toBe('shared-with-file')
    expect(share).toHaveBeenCalledTimes(2)
    expect(share.mock.calls[1]![0]).toEqual({ files: [file] })
  })

  it('canShare negando arquivos => compartilha só texto', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    expect(await shareInvite({ share, canShare: () => false }, { file, text: 'oi' })).toBe('shared-text')
    expect(share).toHaveBeenCalledTimes(1)
  })

  it('usuário cancelou => cancelled (não tenta de novo, não marca nada)', async () => {
    const share = vi.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'AbortError' }))
    expect(await shareInvite({ share, canShare: () => true }, { file, text: 'oi' })).toBe('cancelled')
    expect(share).toHaveBeenCalledTimes(1)
  })

  it('tudo falhou => fallback', async () => {
    const share = vi.fn().mockRejectedValue(new TypeError('nope'))
    expect(await shareInvite({ share, canShare: () => true }, { file, text: 'oi' })).toBe('fallback')
  })
})
