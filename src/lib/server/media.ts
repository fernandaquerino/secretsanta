import 'server-only'
import sharp from 'sharp'
import { bucket } from '@/lib/supabase/admin'
import { checkUpload, extensionFor, IMAGE_TYPES, MAX_IMAGE_BYTES, type SniffedType } from '@/lib/uploads'
import { AppError } from './errors'

export type ImageProfile = 'caricature' | 'cover' | 'photo' | 'wishlist'

/**
 * Caricaturas e capa são artes ricas em detalhe (às vezes com fundo
 * transparente): WEBP de alta qualidade preserva cor e transparência.
 */
const PROFILES: Record<ImageProfile, { max: number; format: 'jpeg' | 'webp' }> = {
  caricature: { max: 1600, format: 'webp' },
  cover: { max: 2400, format: 'webp' },
  photo: { max: 1600, format: 'jpeg' },
  wishlist: { max: 900, format: 'jpeg' },
}

/**
 * Valida e re-codifica a imagem: remove EXIF (inclusive GPS!),
 * corrige orientação e limita dimensões. Devolve o caminho no storage privado.
 */
export async function storeImage(file: File | null | undefined, folder: string, profile: ImageProfile): Promise<string> {
  if (!file || typeof file === 'string' || file.size === 0) throw new AppError('NO_FILE', 'Escolha uma imagem.')
  if (file.size > MAX_IMAGE_BYTES) throw new AppError('TOO_BIG', 'Imagem grande demais (máx. 8 MB).')
  const bytes = new Uint8Array(await file.arrayBuffer())
  const check = checkUpload(bytes, IMAGE_TYPES, MAX_IMAGE_BYTES)
  if (!check.ok) throw new AppError('BAD_FILE', check.error!)

  const { max, format } = PROFILES[profile]
  let pipeline = sharp(bytes, { failOn: 'error', limitInputPixels: 50_000_000 }).rotate().resize({
    width: max,
    height: max,
    fit: 'inside',
    withoutEnlargement: true,
  })
  pipeline = format === 'webp' ? pipeline.webp({ quality: 88, alphaQuality: 100, effort: 5 }) : pipeline.jpeg({ quality: 84, mozjpeg: true })
  let out: Buffer
  try {
    out = await pipeline.toBuffer() // sharp descarta metadados por padrão
  } catch {
    throw new AppError('BAD_FILE', 'Não consegui ler essa imagem. Tenta outra?')
  }
  const type: SniffedType = format === 'webp' ? 'image/webp' : 'image/jpeg'
  const path = `${folder}/${crypto.randomUUID()}.${extensionFor(type)}`
  const { error } = await bucket().upload(path, out, { contentType: type, upsert: false, cacheControl: 'no-store' })
  if (error) {
    console.error('[querinoel] upload falhou', error.message)
    throw new AppError('UPLOAD_FAILED', 'Não consegui salvar a imagem. Tenta de novo?')
  }
  return path
}

export async function removeObjects(paths: Array<string | null | undefined>): Promise<void> {
  const list = paths.filter((p): p is string => !!p)
  if (list.length === 0) return
  const { error } = await bucket().remove(list)
  if (error) console.error('[querinoel] falha ao remover arquivos', error.message)
}

export async function downloadObject(path: string): Promise<{ body: ArrayBuffer; type: string } | null> {
  const { data, error } = await bucket().download(path)
  if (error || !data) return null
  return { body: await data.arrayBuffer(), type: data.type || 'application/octet-stream' }
}
