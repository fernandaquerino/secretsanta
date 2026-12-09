/**
 * Validação de uploads por assinatura binária ("magic bytes").
 * Nunca confiamos na extensão nem no Content-Type enviado pelo cliente.
 */
export type SniffedType = 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif' | 'video/mp4' | 'video/webm'

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024
export const MAX_MEDIA_BYTES = 15 * 1024 * 1024

export function sniffType(bytes: Uint8Array): SniffedType | null {
  const b = bytes
  const at = (i: number) => b[i] ?? -1
  const ascii = (start: number, s: string) => [...s].every((ch, i) => at(start + i) === ch.charCodeAt(0))

  if (at(0) === 0xff && at(1) === 0xd8 && at(2) === 0xff) return 'image/jpeg'
  if (at(0) === 0x89 && ascii(1, 'PNG') && at(4) === 0x0d && at(5) === 0x0a && at(6) === 0x1a && at(7) === 0x0a) return 'image/png'
  if (ascii(0, 'RIFF') && ascii(8, 'WEBP')) return 'image/webp'
  if (ascii(0, 'GIF87a') || ascii(0, 'GIF89a')) return 'image/gif'
  if (ascii(4, 'ftyp')) return 'video/mp4'
  if (at(0) === 0x1a && at(1) === 0x45 && at(2) === 0xdf && at(3) === 0xa3) return 'video/webm'
  return null
}

export const IMAGE_TYPES: SniffedType[] = ['image/jpeg', 'image/png', 'image/webp']

export function extensionFor(type: SniffedType): string {
  return { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'video/mp4': 'mp4', 'video/webm': 'webm' }[type]
}

export interface UploadCheck {
  ok: boolean
  type?: SniffedType
  error?: string
}

export function checkUpload(bytes: Uint8Array, allowed: SniffedType[], maxBytes: number): UploadCheck {
  if (bytes.byteLength === 0) return { ok: false, error: 'Arquivo vazio.' }
  if (bytes.byteLength > maxBytes) return { ok: false, error: `Arquivo grande demais (máx. ${Math.round(maxBytes / 1024 / 1024)} MB).` }
  const type = sniffType(bytes)
  if (!type || !allowed.includes(type)) return { ok: false, error: 'Formato não suportado. Use JPG, PNG ou WEBP.' }
  return { ok: true, type }
}
