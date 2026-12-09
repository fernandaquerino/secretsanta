'use client'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { useRouter } from 'next/navigation'
import { saveParticipant } from '@/app/admin/actions/participants'
import { participantSchema } from '@/lib/validation'
import { Field } from '@/components/ui/Field'
import { useToast } from '@/components/ui/Toast'

type In = z.input<typeof participantSchema>
type Out = z.output<typeof participantSchema>

export function ParticipantForm({
  initial,
  categories,
}: {
  initial?: { id: string; name: string; nickname: string | null; phone: string | null; categoryIds: string[] }
  categories: Array<{ id: string; name: string; locked: boolean }>
}) {
  const toast = useToast()
  const router = useRouter()
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<In, unknown, Out>({
    resolver: zodResolver(participantSchema),
    defaultValues: {
      id: initial?.id ?? null,
      name: initial?.name ?? '',
      nickname: initial?.nickname ?? '',
      phone: initial?.phone ? initial.phone.replace(/^55/, '') : '',
      categoryIds: initial?.categoryIds ?? categories.filter((c) => !c.locked).map((c) => c.id),
    },
  })

  // modalidades trancadas não aparecem como editáveis, mas a participação existente é mantida
  const lockedMine = categories.filter((c) => c.locked && initial?.categoryIds.includes(c.id)).map((c) => c.id)

  const submit = async (v: Out) => {
    const r = await saveParticipant({ ...v, categoryIds: [...new Set([...v.categoryIds, ...lockedMine])] })
    if (!r.ok) return toast(r.error, 'error')
    toast(r.message ?? 'Salvo!')
    if (!initial) {
      reset()
      router.push(`/admin/envolvidos/${r.data.id}`)
    } else router.refresh()
  }

  return (
    <form onSubmit={handleSubmit(submit)} className="mt-4 space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field id="p-name" label="Nome *" error={errors.name?.message}>
          <input id="p-name" className="field" aria-invalid={!!errors.name} {...register('name')} placeholder="Maria Querino" />
        </Field>
        <Field id="p-nick" label="Apelido" error={errors.nickname?.message}>
          <input id="p-nick" className="field" {...register('nickname')} placeholder="Tia Mari" />
        </Field>
        <Field id="p-phone" label="WhatsApp (opcional)" hint="DDD + número" error={errors.phone?.message}>
          <input id="p-phone" className="field" inputMode="tel" autoComplete="off" aria-invalid={!!errors.phone} {...register('phone')} placeholder="(11) 91234-5678" />
        </Field>
      </div>
      <fieldset>
        <legend className="field-label">Participa de</legend>
        {categories.length === 0 ? <p className="text-base">Crie modalidades em “Sorteios” primeiro.</p> : null}
        <Controller
          control={control}
          name="categoryIds"
          render={({ field }) => {
            const value = (field.value ?? []) as string[]
            return (
              <div className="flex flex-wrap gap-2">
                {categories.map((c) => {
                  const checked = c.locked ? lockedMine.includes(c.id) : value.includes(c.id)
                  return (
                    <label key={c.id} className={`flex items-center gap-2 rounded-xl border-[3px] border-tinta bg-white px-3 py-2 font-round font-semibold ${c.locked ? 'opacity-60' : 'cursor-pointer'}`}>
                      <input
                        type="checkbox"
                        className="h-5 w-5 accent-natal"
                        disabled={c.locked}
                        checked={checked}
                        onChange={(e) => field.onChange(e.target.checked ? [...value, c.id] : value.filter((x) => x !== c.id))}
                      />
                      {c.name} {c.locked ? <span title="Modalidade já sorteada">🔒</span> : null}
                    </label>
                  )
                })}
              </div>
            )
          }}
        />
        {categories.some((c) => c.locked) ? <p className="mt-1 text-sm">🔒 = já sorteada. Para mudar participantes, cancele o sorteio dela.</p> : null}
      </fieldset>
      <button type="submit" className="btn btn-red w-full sm:w-auto" disabled={isSubmitting}>
        {isSubmitting ? 'Salvando…' : initial ? '💾 Salvar' : '➕ Cadastrar e enviar caricatura'}
      </button>
    </form>
  )
}
