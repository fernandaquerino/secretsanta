'use client'
import { useRef, useState, useTransition } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { AnimatePresence, motion } from 'motion/react'
import { deleteWishlistItem, saveDontWant, saveWishlistItem } from '@/app/eu/actions'
import { wishlistItemSchema } from '@/lib/validation'
import type { WishlistItemRecord } from '@/lib/types'
import { compressImage } from '@/lib/client/image'
import { celebrate } from '@/lib/client/celebrate'
import { formatMoney } from '@/lib/dates'
import { Field } from '@/components/ui/Field'
import { useToast } from '@/components/ui/Toast'
import { useConfirm } from '@/components/ui/ConfirmDialog'
import { SantaFace } from '@/components/brand/Illustrations'

type Item = WishlistItemRecord & { photoUrl: string | null }
type FormIn = z.input<typeof wishlistItemSchema>
type FormOut = z.output<typeof wishlistItemSchema>

export function WishlistEditor({
  name,
  initialItems,
  categories,
  initialDontWant,
  deadline,
}: {
  name: string
  initialItems: Item[]
  categories: Array<{ id: string; name: string }>
  initialDontWant: string
  deadline: string | null
}) {
  const [items, setItems] = useState<Item[]>(initialItems)
  const [editing, setEditing] = useState<Item | 'new' | null>(initialItems.length === 0 ? 'new' : null)
  const [dontWant, setDontWant] = useState(initialDontWant)
  const [savingDw, startDw] = useTransition()
  const toast = useToast()
  const confirm = useConfirm()

  const remove = async (it: Item) => {
    const ok = await confirm({ title: 'Apagar pedido?', body: <p>“{it.name}” vai sumir da sua cartinha.</p>, confirmLabel: 'Apagar', tone: 'danger' })
    if (!ok) return
    const res = await deleteWishlistItem(it.id)
    if (!res.ok) return toast(res.error, 'error')
    setItems((s) => s.filter((x) => x.id !== it.id))
    toast(res.message ?? 'Apagado!')
  }

  const catName = (id: string | null) => (id ? categories.find((c) => c.id === id)?.name : null)

  return (
    <div className="space-y-8">
      <section className="airmail rounded-3xl shadow-[6px_6px_0_0_#2A1A14]">
        <div className="letter-paper rounded-2xl px-5 pb-8 pl-14 pt-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="font-display text-4xl text-natal sm:text-5xl">Minha lista de exigências</h1>
              <p className="mt-3 font-round text-xl font-semibold">Querido Papai Noel,</p>
              <p className="text-lg">este ano eu, {name}, fui (quase) bonzinho(a). Por isso, peço:</p>
            </div>
            <SantaFace className="hidden h-24 w-24 shrink-0 rotate-6 sm:block" />
          </div>
          <p className="sticker mt-4 -rotate-1 bg-dourado text-lg">Pede com moderação. Aqui ninguém é herdeiro.</p>
          {deadline ? <p className="mt-3 font-round font-bold text-natal">⏰ Prazo pra caprichar na lista: {deadline}</p> : null}

          <ol className="mt-6 space-y-3">
            <AnimatePresence initial={false}>
              {items.map((it, idx) => (
                <motion.li key={it.id} layout initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40 }}
                  className="flex items-start gap-3 rounded-2xl border-[3px] border-tinta bg-white p-3 shadow-[3px_3px_0_0_#2A1A14]">
                  <span className="mt-1 font-display text-2xl text-natal">{idx + 1}.</span>
                  {it.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={it.photoUrl} alt="" className="h-16 w-16 shrink-0 rounded-xl border-2 border-tinta object-cover" />
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <p className="font-round text-xl font-bold break-words">{it.name}</p>
                    <p className="text-base text-tinta/75">
                      {[it.approxPrice !== null ? `~${formatMoney(it.approxPrice)}` : null, it.size && `Tam. ${it.size}`, it.color, catName(it.categoryId) && `Só p/ ${catName(it.categoryId)}`]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    {it.url ? <p className="truncate text-base text-alegre">🔗 {new URL(it.url).hostname}</p> : null}
                  </div>
                  <div className="flex shrink-0 flex-col gap-2">
                    <button type="button" className="btn btn-sm btn-gold" onClick={() => setEditing(it)} aria-label={`Editar ${it.name}`}>
                      ✏️
                    </button>
                    <button type="button" className="btn btn-sm btn-cream" onClick={() => remove(it)} aria-label={`Apagar ${it.name}`}>
                      🗑️
                    </button>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ol>

          {editing ? (
            <ItemForm
              key={editing === 'new' ? 'new' : editing.id}
              item={editing === 'new' ? null : editing}
              categories={categories}
              onCancel={() => setEditing(null)}
              onSaved={(saved, phrase) => {
                setItems((s) => (s.some((x) => x.id === saved.id) ? s.map((x) => (x.id === saved.id ? saved : x)) : [...s, saved]))
                setEditing(null)
                toast(phrase)
                void celebrate()
              }}
            />
          ) : (
            <button type="button" className="btn btn-xl btn-red mt-6 w-full" onClick={() => setEditing('new')}>
              ➕ Adicionar pedido
            </button>
          )}
          <p className="mt-6 text-right font-round text-lg font-semibold">Com carinho (e expectativa),<br />{name} ❤️</p>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="font-display text-3xl text-natal">🚫 O que eu NÃO quero ganhar</h2>
        <p className="mt-1 text-lg">Opcional. Meia? Panela? Perfume de rodoviária? Avisa aqui.</p>
        <form
          className="mt-4 space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            startDw(async () => {
              const res = await saveDontWant(dontWant)
              toast(res.ok ? res.message ?? 'Salvo!' : res.error, res.ok ? 'success' : 'error')
            })
          }}
        >
          <label htmlFor="dont-want" className="sr-only">
            O que você não quer ganhar
          </label>
          <textarea id="dont-want" className="field" maxLength={1000} value={dontWant} onChange={(e) => setDontWant(e.target.value)} placeholder="Ex.: meia, chinelo, livro de autoajuda…" />
          <button type="submit" className="btn btn-pine w-full sm:w-auto" disabled={savingDw}>
            {savingDw ? 'Salvando…' : 'Salvar'}
          </button>
        </form>
      </section>
    </div>
  )
}

function ItemForm({
  item,
  categories,
  onCancel,
  onSaved,
}: {
  item: Item | null
  categories: Array<{ id: string; name: string }>
  onCancel: () => void
  onSaved: (item: Item, phrase: string) => void
}) {
  const toast = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const [photo, setPhoto] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(item?.photoUrl ?? null)
  const [removePhoto, setRemovePhoto] = useState(false)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(wishlistItemSchema),
    defaultValues: {
      id: item?.id ?? null,
      name: item?.name ?? '',
      url: item?.url ?? '',
      size: item?.size ?? '',
      color: item?.color ?? '',
      approxPrice: item?.approxPrice != null ? String(item.approxPrice).replace('.', ',') : '',
      notes: item?.notes ?? '',
      categoryId: item?.categoryId ?? '',
    },
  })

  const onPhoto = async (f: File | undefined) => {
    if (!f) return
    try {
      const small = await compressImage(f, 1000, 0.82)
      setPhoto(small)
      setPreview(URL.createObjectURL(small))
      setRemovePhoto(false)
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Imagem inválida', 'error')
    }
  }

  const submit = async (v: FormOut) => {
    const fd = new FormData()
    if (item?.id) fd.set('id', item.id)
    fd.set('name', v.name)
    for (const [k, val] of [
      ['url', v.url],
      ['size', v.size],
      ['color', v.color],
      ['approxPrice', v.approxPrice],
      ['notes', v.notes],
      ['categoryId', v.categoryId],
    ] as const) {
      if (val !== null && val !== undefined && val !== '') fd.set(k, String(val))
    }
    if (photo) fd.set('photo', photo)
    if (removePhoto) fd.set('removePhoto', 'true')
    const res = await saveWishlistItem(fd)
    if (!res.ok) return toast(res.error, 'error')
    onSaved({ ...res.data.item, photoUrl: res.data.item.hasPhoto ? (photo ? preview : item?.photoUrl ?? null) : null }, res.data.phrase)
  }

  const err = (k: keyof FormIn) => (errors[k]?.message as string | undefined) ?? undefined

  return (
    <form onSubmit={handleSubmit(submit)} className="mt-6 space-y-4 rounded-2xl border-[3px] border-tinta bg-creme p-4 shadow-[4px_4px_0_0_#2A1A14]" noValidate>
      <h2 className="font-display text-2xl">{item ? 'Editar pedido' : 'Novo pedido'}</h2>
      <Field id="w-name" label="O que você quer? *" error={err('name')}>
        <input id="w-name" className="field" autoFocus aria-invalid={!!errors.name} aria-describedby="w-name-error" {...register('name')} placeholder="Ex.: Air fryer (sim, outra)" />
      </Field>
      <Field id="w-url" label="Link de onde comprar" hint="Opcional. Cola o link da loja." error={err('url')}>
        <input id="w-url" className="field" inputMode="url" aria-invalid={!!errors.url} {...register('url')} placeholder="https://…" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field id="w-size" label="Tamanho" error={err('size')}>
          <input id="w-size" className="field" {...register('size')} placeholder="M, 40…" />
        </Field>
        <Field id="w-color" label="Cor" error={err('color')}>
          <input id="w-color" className="field" {...register('color')} placeholder="Qualquer uma" />
        </Field>
        <Field id="w-price" label="Valor aproximado" error={err('approxPrice')}>
          <input id="w-price" className="field" inputMode="decimal" aria-invalid={!!errors.approxPrice} {...register('approxPrice')} placeholder="R$ 80" />
        </Field>
      </div>
      <Field id="w-notes" label="Observações" error={err('notes')}>
        <textarea id="w-notes" className="field" maxLength={500} {...register('notes')} placeholder="Ex.: pode ser o genérico, não sou exigente (sou sim)" />
      </Field>
      {categories.length > 1 ? (
        <Field id="w-cat" label="Vale para qual sorteio?">
          <select id="w-cat" className="field" {...register('categoryId')}>
            <option value="">Todos os sorteios</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                Só {c.name}
              </option>
            ))}
          </select>
        </Field>
      ) : null}
      <div>
        <span className="field-label">Foto (opcional)</span>
        <div className="flex items-center gap-3">
          {preview && !removePhoto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="Prévia da foto" className="h-20 w-20 rounded-xl border-[3px] border-tinta object-cover" />
          ) : null}
          <button type="button" className="btn btn-sm btn-white" onClick={() => fileRef.current?.click()}>
            📷 {preview && !removePhoto ? 'Trocar foto' : 'Escolher foto'}
          </button>
          {preview && !removePhoto ? (
            <button type="button" className="btn btn-sm btn-cream" onClick={() => { setRemovePhoto(true); setPhoto(null) }}>
              Remover
            </button>
          ) : null}
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/*" className="sr-only" tabIndex={-1} aria-label="Foto do presente" onChange={(e) => onPhoto(e.target.files?.[0])} />
        </div>
      </div>
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button type="button" className="btn btn-cream" onClick={onCancel}>
          Cancelar
        </button>
        <button type="submit" className="btn btn-green" disabled={isSubmitting}>
          {isSubmitting ? 'Enviando pro Polo Norte…' : '📮 Salvar na cartinha'}
        </button>
      </div>
    </form>
  )
}
