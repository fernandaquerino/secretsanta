'use client'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { saveEvent } from '@/app/admin/actions/event'
import { eventSchema } from '@/lib/validation'
import type { EventRecord } from '@/lib/types'
import { Field, Toggle } from '@/components/ui/Field'
import { useToast } from '@/components/ui/Toast'

/** No formulário, as regras são um texto com uma regra por linha. */
const formSchema = eventSchema.extend({
  rules: z
    .string()
    .transform((s) => s.split('\n').map((t) => t.trim()).filter(Boolean))
    .pipe(z.array(z.string().max(300, 'Regra muito longa (máx. 300)')).max(30, 'Máximo de 30 regras')),
})
type In = z.input<typeof formSchema>
type Out = z.output<typeof formSchema>

export function EventForm({ event }: { event: EventRecord }) {
  const toast = useToast()
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting, isDirty },
    reset,
    getValues,
  } = useForm<In, unknown, Out>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: event.name,
      edition: event.edition,
      eventDate: event.eventDate,
      eventTime: event.eventTime ?? '',
      locationName: event.locationName ?? '',
      address: event.address ?? '',
      mapsUrl: event.mapsUrl ?? '',
      mainSlogan: event.mainSlogan,
      secondarySlogan: event.secondarySlogan,
      welcomeTitle: event.welcomeTitle,
      welcomeMessage: event.welcomeMessage,
      rules: event.rules.join('\n'),
      giftValueNotes: event.giftValueNotes ?? '',
      wishlistDeadline: event.wishlistDeadline ?? '',
      forbidRepeatAcrossCategories: event.forbidRepeatAcrossCategories,
      features: event.features,
      animationSettings: event.animationSettings,
      inviteMessage: event.inviteMessage,
      reminderMessage: event.reminderMessage,
    },
  })

  const submit = async (v: Out) => {
    const r = await saveEvent(v)
    toast(r.ok ? r.message ?? 'Salvo!' : r.error, r.ok ? 'success' : 'error')
    if (r.ok) reset(getValues())
  }
  const e = (path: string) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const v = path.split('.').reduce<any>((o, k) => o?.[k], errors)
    return v?.message as string | undefined
  }

  return (
    <form onSubmit={handleSubmit(submit)} className="space-y-8" noValidate>
      <Section title="🏷️ Identidade">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="name" label="Nome do evento" error={e('name')}>
            <input id="name" className="field" {...register('name')} />
          </Field>
          <Field id="edition" label="Edição" error={e('edition')}>
            <input id="edition" className="field" {...register('edition')} />
          </Field>
          <Field id="mainSlogan" label="Slogan principal" error={e('mainSlogan')}>
            <input id="mainSlogan" className="field" {...register('mainSlogan')} />
          </Field>
          <Field id="secondarySlogan" label="Slogan secundário" error={e('secondarySlogan')}>
            <input id="secondarySlogan" className="field" {...register('secondarySlogan')} />
          </Field>
          <Field id="welcomeTitle" label="Título de boas-vindas" error={e('welcomeTitle')}>
            <input id="welcomeTitle" className="field" {...register('welcomeTitle')} />
          </Field>
          <Field id="welcomeMessage" label="Mensagem de boas-vindas" error={e('welcomeMessage')} className="sm:col-span-2">
            <textarea id="welcomeMessage" className="field" rows={3} {...register('welcomeMessage')} />
          </Field>
        </div>
      </Section>

      <Section title="📅 Quando e onde">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field id="eventDate" label="Data" error={e('eventDate')}>
            <input id="eventDate" type="date" className="field" {...register('eventDate')} />
          </Field>
          <Field id="eventTime" label="Horário" error={e('eventTime')}>
            <input id="eventTime" type="time" className="field" {...register('eventTime')} />
          </Field>
          <Field id="wishlistDeadline" label="Prazo das listas de desejos" error={e('wishlistDeadline')}>
            <input id="wishlistDeadline" type="date" className="field" {...register('wishlistDeadline')} />
          </Field>
          <Field id="locationName" label="Local" error={e('locationName')}>
            <input id="locationName" className="field" placeholder="Casa da Vó" {...register('locationName')} />
          </Field>
          <Field id="address" label="Endereço" error={e('address')} className="sm:col-span-2">
            <input id="address" className="field" {...register('address')} />
          </Field>
          <Field id="mapsUrl" label="Link do mapa" error={e('mapsUrl')} className="sm:col-span-3">
            <input id="mapsUrl" className="field" inputMode="url" placeholder="https://maps.google.com/…" {...register('mapsUrl')} />
          </Field>
        </div>
      </Section>

      <Section title="📜 Regras e valores">
        <Field id="rules" label="Regras da casa" hint="Uma regra por linha. Ex.: Proibido falar de política antes da sobremesa." error={e('rules')}>
          <textarea id="rules" className="field" rows={6} {...register('rules')} />
        </Field>
        <Field id="giftValueNotes" label="Observações sobre valores dos presentes" hint="As faixas de valor ficam em cada modalidade." error={e('giftValueNotes')} className="mt-4">
          <textarea id="giftValueNotes" className="field" rows={2} {...register('giftValueNotes')} />
        </Field>
      </Section>

      <Section title="✨ Recursos e animações">
        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              ['features.menu', 'Cardápio (O Que Interessa de Verdade)'],
              ['features.gallery', 'Arquivo de Vergonha da Família'],
              ['features.sounds', 'Efeitos sonoros (opcionais pra cada pessoa)'],
              ['features.music', 'Botão de música de fundo'],
              ['features.confetti', 'Chuva de confete na revelação'],
              ['forbidRepeatAcrossCategories', 'Proibir tirar a mesma pessoa em modalidades diferentes'],
            ] as const
          ).map(([name, label]) => (
            <Controller
              key={name}
              control={control}
              name={name}
              render={({ field }) => <Toggle id={name} label={label} checked={!!field.value} onChange={field.onChange} />}
            />
          ))}
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field id="revealSpeed" label="Velocidade da revelação">
            <select id="revealSpeed" className="field" {...register('animationSettings.revealSpeed')}>
              <option value="fast">Rápida (pra quem não aguenta)</option>
              <option value="normal">Normal</option>
              <option value="dramatic">Dramática (novela das nove)</option>
            </select>
          </Field>
        </div>
      </Section>

      <Section title="📲 Mensagens do WhatsApp">
        <p className="mb-3 rounded-xl bg-creme p-3 text-base">
          Variáveis: <code>{'{nome}'}</code> <code>{'{apelido}'}</code> <code>{'{link}'}</code> <code>{'{edicao}'}</code> <code>{'{data}'}</code> — o{' '}
          <code>{'{link}'}</code> é obrigatório.
        </p>
        <div className="grid gap-4 lg:grid-cols-2">
          <Field id="inviteMessage" label="Convite" error={e('inviteMessage')}>
            <textarea id="inviteMessage" className="field" rows={8} {...register('inviteMessage')} />
          </Field>
          <Field id="reminderMessage" label="Lembrete" error={e('reminderMessage')}>
            <textarea id="reminderMessage" className="field" rows={8} {...register('reminderMessage')} />
          </Field>
        </div>
      </Section>

      <div className="sticky bottom-4 z-20 flex justify-end">
        <button type="submit" className="btn btn-xl btn-red" disabled={isSubmitting}>
          {isSubmitting ? 'Salvando…' : isDirty ? '💾 Salvar alterações' : '💾 Salvar'}
        </button>
      </div>
    </form>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card p-5">
      <h2 className="mb-4 font-display text-2xl">{title}</h2>
      {children}
    </section>
  )
}
