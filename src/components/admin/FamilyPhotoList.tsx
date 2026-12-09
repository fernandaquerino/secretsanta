'use client'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { deleteFamilyPhoto, updateFamilyPhoto } from '@/app/admin/actions/content'
import type { FamilyPhotoRecord } from '@/lib/types'
import { useToast } from '@/components/ui/Toast'
import { useConfirm } from '@/components/ui/ConfirmDialog'

export function FamilyPhotoList({ photos }: { photos: Array<FamilyPhotoRecord & { url: string }> }) {
  if (!photos.length) return <p className="mt-4 text-lg text-tinta/70">Nenhuma foto ainda.</p>
  return (
    <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {photos.map((p) => (
        <PhotoItem key={p.id} photo={p} />
      ))}
    </ul>
  )
}

function PhotoItem({ photo }: { photo: FamilyPhotoRecord & { url: string } }) {
  const [caption, setCaption] = useState(photo.caption ?? '')
  const [year, setYear] = useState(photo.year ? String(photo.year) : '')
  const [sticker, setSticker] = useState(photo.sticker ?? '')
  const [pending, start] = useTransition()
  const toast = useToast()
  const confirm = useConfirm()
  const router = useRouter()
  return (
    <li className="polaroid space-y-2 !pb-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photo.url} alt={photo.caption ?? 'Foto da família'} className="aspect-square w-full object-cover" loading="lazy" />
      <input className="field !min-h-10 !py-1 text-base" aria-label="Legenda" value={caption} maxLength={200} onChange={(e) => setCaption(e.target.value)} placeholder="Legenda" />
      <div className="flex gap-2">
        <input className="field !min-h-10 !py-1 text-base" aria-label="Ano" value={year} inputMode="numeric" maxLength={4} onChange={(e) => setYear(e.target.value.replace(/\D/g, ''))} placeholder="Ano" />
        <input className="field !min-h-10 !py-1 text-base" aria-label="Adesivo" value={sticker} maxLength={40} onChange={(e) => setSticker(e.target.value)} placeholder="Adesivo" />
      </div>
      <div className="flex gap-2">
        <button type="button" className="btn btn-sm btn-green flex-1" disabled={pending}
          onClick={() => start(async () => { const r = await updateFamilyPhoto({ id: photo.id, caption, year, sticker }); toast(r.ok ? r.message ?? 'Salvo' : r.error, r.ok ? 'success' : 'error'); router.refresh() })}>
          💾
        </button>
        <button type="button" className="btn btn-sm btn-cream" aria-label="Apagar foto" disabled={pending}
          onClick={async () => {
            if (!(await confirm({ title: 'Apagar foto?', confirmLabel: 'Apagar', tone: 'danger' }))) return
            start(async () => { const r = await deleteFamilyPhoto(photo.id); toast(r.ok ? r.message ?? 'Apagada' : r.error, r.ok ? 'success' : 'error'); router.refresh() })
          }}>
          🗑️
        </button>
      </div>
    </li>
  )
}
