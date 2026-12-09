'use client'
import { createClient } from '@supabase/supabase-js'
import { prepareGifUpload, registerGif } from '@/app/admin/actions/gifs'

/**
 * Envia o GIF direto ao bucket privado por URL assinada (o arquivo não passa
 * pela função serverless) e depois pede ao servidor para validar e registrar.
 */
export async function uploadInviteGif(participantId: string, blob: Blob, hash: string) {
  const prep = await prepareGifUpload(participantId)
  if (!prep.ok) throw new Error(prep.error)
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anon) throw new Error('Supabase não configurado')
  const supa = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } })
  const { error } = await supa.storage.from(prep.data.bucket).uploadToSignedUrl(prep.data.path, prep.data.token, blob, { contentType: 'image/gif' })
  if (error) throw new Error('Falha ao enviar o GIF para o armazenamento.')
  const reg = await registerGif(participantId, prep.data.path, hash)
  if (!reg.ok) throw new Error(reg.error)
  return reg.data
}
