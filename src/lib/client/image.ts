'use client'
/** Reduz fotos no navegador antes de enviar (fotos de celular têm 5–12 MB). */
export async function compressImage(file: File, maxDim = 1600, quality = 0.85, type: 'image/jpeg' | 'image/png' = 'image/jpeg'): Promise<File> {
  if (!file.type.startsWith('image/')) throw new Error('Escolha uma imagem (JPG, PNG ou WEBP).')
  const bitmap = await createImageBitmap(file).catch(() => null)
  if (!bitmap) throw new Error('Não consegui abrir essa imagem. Tenta tirar um print dela?')
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height))
  const w = Math.round(bitmap.width * scale)
  const h = Math.round(bitmap.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  if (type === 'image/jpeg') {
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, w, h)
  }
  ctx.drawImage(bitmap, 0, 0, w, h)
  bitmap.close()
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, type, quality))
  if (!blob) throw new Error('Falha ao preparar a imagem.')
  return new File([blob], type === 'image/png' ? 'imagem.png' : 'imagem.jpg', { type })
}

export function canvasToFile(canvas: HTMLCanvasElement, name: string, type = 'image/png', quality?: number): Promise<File> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(new File([b], name, { type })) : reject(new Error('Falha ao gerar imagem'))), type, quality),
  )
}

/** Limite seguro abaixo dos 4 MB das Server Actions / 4,5 MB da Vercel. */
export const ART_UPLOAD_LIMIT = 3.6 * 1024 * 1024
const ART_TYPES = ['image/jpeg', 'image/png', 'image/webp']

/**
 * Prepara uma ARTE pronta (caricatura/capa) para envio sem estragar a qualidade:
 * se já cabe no limite, envia o arquivo original; senão reduz para 2000 px
 * (WEBP quando o navegador suporta, preservando transparência; senão JPEG).
 * O servidor ainda valida e re-codifica.
 */
export async function prepareArtUpload(file: File): Promise<File> {
  if (!ART_TYPES.includes(file.type) && !file.type.startsWith('image/')) throw new Error('Escolha uma imagem (JPG, PNG ou WEBP).')
  if (ART_TYPES.includes(file.type) && file.size <= ART_UPLOAD_LIMIT) return file
  for (const [max, type, q] of [
    [2000, 'image/webp', 0.9],
    [2000, 'image/jpeg', 0.9],
    [1600, 'image/jpeg', 0.85],
  ] as const) {
    const out = await resizeTo(file, max, type, q)
    if (out && out.type === type && out.size <= ART_UPLOAD_LIMIT) return out
  }
  throw new Error('Imagem grande demais mesmo depois de reduzir. Tente exportar em tamanho menor.')
}

async function resizeTo(file: File, maxDim: number, type: 'image/webp' | 'image/jpeg', quality: number): Promise<File | null> {
  const bitmap = await createImageBitmap(file).catch(() => null)
  if (!bitmap) throw new Error('Não consegui abrir essa imagem.')
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d')!
  if (type === 'image/jpeg') {
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, type, quality))
  return blob ? new File([blob], type === 'image/webp' ? 'arte.webp' : 'arte.jpg', { type: blob.type }) : null
}
