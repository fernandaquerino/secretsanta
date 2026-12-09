'use client'
import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { uploadFamilyPhoto } from '@/app/admin/actions/content'
import { compressImage } from '@/lib/client/image'
import { useToast } from '@/components/ui/Toast'

/** Upload de fotos da família (galeria/carrossel) com compressão no navegador. */
export function PhotoUploader({ kind }: { kind: 'extra' | 'shame' }) {
  const input = useRef<HTMLInputElement>(null)
  const [caption, setCaption] = useState('')
  const [year, setYear] = useState('')
  const [sticker, setSticker] = useState('')
  const [pending, start] = useTransition()
  const toast = useToast()
  const router = useRouter()

  const onFile = (f: File | undefined) => {
    if (!f) return
    start(async () => {
      try {
        const small = await compressImage(f, 1600, 0.85)
        const fd = new FormData()
        fd.set('photo', small)
        fd.set('kind', kind)
        if (caption) fd.set('caption', caption)
        if (year) fd.set('year', year)
        if (sticker) fd.set('sticker', sticker)
        const r = await uploadFamilyPhoto(fd)
        toast(r.ok ? r.message ?? 'Enviada!' : r.error, r.ok ? 'success' : 'error')
        if (r.ok) {
          setCaption('')
          setYear('')
          setSticker('')
          router.refresh()
        }
      } catch (e) {
        toast(e instanceof Error ? e.message : 'Falhou', 'error')
      } finally {
        if (input.current) input.current.value = ''
      }
    })
  }

  return (
    <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end">
      {(
        <div className="grid flex-1 gap-3 sm:grid-cols-3">
          <label>
            <span className="field-label">Legenda</span>
            <input className="field" maxLength={200} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Tio dormindo no pavê" />
          </label>
          <label>
            <span className="field-label">Ano</span>
            <input className="field" inputMode="numeric" maxLength={4} value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, ''))} placeholder="2019" />
          </label>
          <label>
            <span className="field-label">Adesivo</span>
            <input className="field" maxLength={40} value={sticker} onChange={(e) => setSticker(e.target.value)} placeholder="LENDÁRIO" />
          </label>
        </div>
      )}
      <button type="button" className="btn btn-red" disabled={pending} onClick={() => input.current?.click()}>
        {pending ? 'Enviando…' : '📷 Adicionar foto'}
      </button>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/*" className="sr-only" tabIndex={-1} aria-label="Escolher foto" onChange={(e) => onFile(e.target.files?.[0])} />
    </div>
  )
}
