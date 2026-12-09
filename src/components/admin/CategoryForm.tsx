'use client'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { useRouter } from 'next/navigation'
import { saveCategory } from '@/app/admin/actions/categories'
import { categorySchema } from '@/lib/validation'
import type { CategoryRecord } from '@/lib/types'
import { Field, Toggle } from '@/components/ui/Field'
import { useToast } from '@/components/ui/Toast'

type In = z.input<typeof categorySchema>
type Out = z.output<typeof categorySchema>

const PRESETS: Record<string, Partial<In>> = {
  bem: { name: 'Amigo do Bem', kind: 'bem', color: 'green', description: 'Presente de verdade, com carinho.' },
  onca: { name: 'Amigo da Onça', kind: 'onca', color: 'red', description: 'Quanto mais inútil e engraçado, melhor.' },
  tradicional: { name: 'Amigo Secreto', kind: 'tradicional', color: 'gold', description: 'O clássico que nunca falha.' },
}

export function CategoryForm({ category, locked = false }: { category?: CategoryRecord; locked?: boolean }) {
  const toast = useToast()
  const router = useRouter()
  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<In, unknown, Out>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      id: category?.id ?? null,
      name: category?.name ?? '',
      kind: category?.kind ?? 'custom',
      description: category?.description ?? '',
      rules: category?.rules ?? '',
      minValue: category?.minValue != null ? String(category.minValue) : '',
      maxValue: category?.maxValue != null ? String(category.maxValue) : '',
      color: category?.color ?? 'red',
      forbidReciprocal: category?.forbidReciprocal ?? false,
    },
  })

  const submit = async (v: Out) => {
    const r = await saveCategory(v)
    if (!r.ok) return toast(r.error, 'error')
    toast(r.message ?? 'Salvo!')
    if (!category) router.push(`/admin/modalidades/${r.data.id}`)
    else router.refresh()
  }

  return (
    <form onSubmit={handleSubmit(submit)} className="mt-4 space-y-4" noValidate>
      {!category ? (
        <div className="flex flex-wrap gap-2">
          <span className="font-round font-semibold">Atalhos:</span>
          {Object.entries(PRESETS).map(([k, p]) => (
            <button
              key={k}
              type="button"
              className="btn btn-sm btn-cream"
              onClick={() => Object.entries(p).forEach(([f, val]) => setValue(f as keyof In, val as never, { shouldDirty: true }))}
            >
              {p.name}
            </button>
          ))}
        </div>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="c-name" label="Nome *" error={errors.name?.message}>
          <input id="c-name" className="field" aria-invalid={!!errors.name} {...register('name')} />
        </Field>
        <Field id="c-kind" label="Tipo">
          <select id="c-kind" className="field" {...register('kind')}>
            <option value="bem">😇 Amigo do Bem</option>
            <option value="onca">🐆 Amigo da Onça</option>
            <option value="tradicional">🎁 Tradicional</option>
            <option value="custom">✨ Personalizada</option>
          </select>
        </Field>
        <Field id="c-min" label="Valor mínimo (R$)" error={errors.minValue?.message}>
          <input id="c-min" className="field" inputMode="decimal" {...register('minValue')} placeholder="50" />
        </Field>
        <Field id="c-max" label="Valor máximo (R$)" error={errors.maxValue?.message}>
          <input id="c-max" className="field" inputMode="decimal" {...register('maxValue')} placeholder="100" />
        </Field>
        <Field id="c-desc" label="Descrição curtinha" error={errors.description?.message} className="sm:col-span-2">
          <input id="c-desc" className="field" {...register('description')} />
        </Field>
        <Field id="c-rules" label="Regras desta modalidade" error={errors.rules?.message} className="sm:col-span-2">
          <textarea id="c-rules" className="field" rows={3} {...register('rules')} placeholder="Ex.: proibido dar dinheiro. Embrulho criativo vale ponto." />
        </Field>
        <Field id="c-color" label="Cor da caixa de presente">
          <select id="c-color" className="field" {...register('color')}>
            <option value="red">Vermelho natalino</option>
            <option value="green">Verde alegre</option>
            <option value="gold">Dourado</option>
            <option value="pine">Verde pinheiro</option>
          </select>
        </Field>
        <Controller
          control={control}
          name="forbidReciprocal"
          render={({ field }) => (
            <Toggle
              id="c-recip"
              label={`Proibir pares recíprocos${locked ? ' 🔒' : ''}`}
              hint="Se A tirar B, B não pode tirar A."
              checked={!!field.value}
              onChange={(v) => !locked && field.onChange(v)}
            />
          )}
        />
      </div>
      <button type="submit" className="btn btn-red" disabled={isSubmitting}>
        {isSubmitting ? 'Salvando…' : category ? '💾 Salvar modalidade' : '➕ Criar modalidade'}
      </button>
    </form>
  )
}
