import { describe, expect, it } from 'vitest'
import { checkUpload, IMAGE_TYPES, sniffType } from '@/lib/uploads'

const bytes = (...b: number[]) => new Uint8Array(b)
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0))

describe('validação de uploads por assinatura binária', () => {
  it('reconhece formatos suportados', () => {
    expect(sniffType(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe('image/jpeg')
    expect(sniffType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe('image/png')
    expect(sniffType(bytes(...ascii('RIFF'), 0, 0, 0, 0, ...ascii('WEBP')))).toBe('image/webp')
    expect(sniffType(bytes(...ascii('GIF89a')))).toBe('image/gif')
    expect(sniffType(bytes(0, 0, 0, 0x18, ...ascii('ftypmp42')))).toBe('video/mp4')
    expect(sniffType(bytes(0x1a, 0x45, 0xdf, 0xa3))).toBe('video/webm')
  })

  it('ignora extensão/Content-Type e rejeita o resto', () => {
    expect(sniffType(bytes(...ascii('<svg xmlns=')))).toBeNull()
    expect(sniffType(bytes(...ascii('<?php echo')))).toBeNull()
    expect(sniffType(bytes(0x25, 0x50, 0x44, 0x46))).toBeNull() // PDF
    expect(sniffType(new Uint8Array())).toBeNull()
  })

  it('checkUpload aplica tipo permitido e tamanho máximo', () => {
    const jpg = bytes(0xff, 0xd8, 0xff, 0xe0)
    expect(checkUpload(jpg, IMAGE_TYPES, 10)).toEqual({ ok: true, type: 'image/jpeg' })
    expect(checkUpload(jpg, IMAGE_TYPES, 2).ok).toBe(false)
    expect(checkUpload(bytes(...ascii('GIF89a')), IMAGE_TYPES, 100).ok).toBe(false) // gif não é foto aceita
    expect(checkUpload(new Uint8Array(), IMAGE_TYPES, 100).ok).toBe(false)
  })
})
