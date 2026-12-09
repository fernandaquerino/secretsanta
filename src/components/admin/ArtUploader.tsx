'use client'
import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { prepareArtUpload } from '@/lib/client/image'
import { useToast } from '@/components/ui/Toast'
import { useConfirm } from '@/components/ui/ConfirmDialog'
import { cn } from '@/lib/cn'
import type { ActionResult } from '@/lib/types'

/**
 * Upload de arte pronta (capa da família / caricatura): prévia, trocar e
 * remover. Aceita tocar para escolher ou arrastar e soltar o arquivo.
 */
export function ArtUploader({
  field,
  currentUrl,
  label,
  upload,
  remove,
  aspect = 'square',
  compact = false,
}: {
  field: string
  currentUrl: string | null
  label: string
  upload: (fd: FormData) => Promise<ActionResult>
  remove?: () => Promise<ActionResult>
  aspect?: 'square' | 'wide'
  compact?: boolean
}) {
  const input = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<string | null>(currentUrl)
  const [dragging, setDragging] = useState(false)
  const [pending, start] = useTransition()
  const toast = useToast()
  const confirm = useConfirm()
  const router = useRouter()

  const send = (f: File | undefined) => {
    if (!f) return
    start(async () => {
      try {
        const file = await prepareArtUpload(f)
        const fd = new FormData()
        fd.set(field, file)
        const r = await upload(fd)
        toast(r.ok ? r.message ?? 'Salvo!' : r.error, r.ok ? 'success' : 'error')
        if (r.ok) {
          setPreview(URL.createObjectURL(file))
          router.refresh()
        }
      } catch (e) {
        toast(e instanceof Error ? e.message : 'Falhou', 'error')
      } finally {
        if (input.current) input.current.value = ''
      }
    })
  }

  const doRemove = async () => {
    if (!remove) return
    if (!(await confirm({ title: `Remover ${label.toLowerCase()}?`, confirmLabel: 'Remover', tone: 'danger' }))) return
    start(async () => {
      const r = await remove()
      toast(r.ok ? r.message ?? 'Removida' : r.error, r.ok ? 'success' : 'error')
      if (r.ok) {
        setPreview(null)
        router.refresh()
      }
    })
  }

  const box = aspect === 'wide' ? 'aspect-[4/3]' : 'aspect-square'

  return (
    <div className={cn('flex gap-3', compact ? 'items-center' : 'flex-col sm:flex-row sm:items-end')}>
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          send(e.dataTransfer.files?.[0])
        }}
        disabled={pending}
        aria-label={preview ? `Trocar ${label.toLowerCase()}` : `Enviar ${label.toLowerCase()}`}
        className={cn(
          'relative shrink-0 overflow-hidden rounded-2xl border-[3px] bg-creme transition',
          compact ? 'w-20' : aspect === 'wide' ? 'w-full max-w-md' : 'w-56',
          box,
          dragging ? 'scale-105 border-dashed border-natal' : preview ? 'border-tinta shadow-[4px_4px_0_0_#2A1A14]' : 'border-dashed border-tinta/50',
        )}
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt={label} className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full flex-col items-center justify-center gap-1 p-2 text-center font-round font-semibold text-tinta/70">
            <span className={compact ? 'text-2xl' : 'text-5xl'} aria-hidden>
              🖼️
            </span>
            {compact ? null : <span>Toque ou arraste a imagem aqui</span>}
          </span>
        )}
        {pending ? <span className="absolute inset-0 flex items-center justify-center bg-tinta/60 font-round font-bold text-creme">Enviando…</span> : null}
      </button>
      <div className={cn('flex gap-2', compact ? 'flex-col' : 'flex-wrap')}>
        <button type="button" className={cn('btn btn-red', compact && 'btn-sm')} disabled={pending} onClick={() => input.current?.click()}>
          {preview ? '🔁 Trocar' : '📤 Enviar'} {compact ? '' : label.toLowerCase()}
        </button>
        {preview && remove ? (
          <button type="button" className={cn('btn btn-cream', compact && 'btn-sm')} disabled={pending} onClick={doRemove}>
            🗑️ {compact ? '' : 'Remover'}
          </button>
        ) : null}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        tabIndex={-1}
        aria-label={`Arquivo: ${label}`}
        onChange={(e) => send(e.target.files?.[0])}
      />
    </div>
  )
}
