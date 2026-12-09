/** Esquemas Zod compartilhados entre formulários (cliente) e ações (servidor). */
import { z } from 'zod'

const trimmed = (max: number) => z.string().trim().max(max, `Máximo de ${max} caracteres`)
const optionalText = (max: number) =>
  trimmed(max)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null))

const money = z
  .union([z.number(), z.string()])
  .optional()
  .nullable()
  .transform((v, ctx) => {
    if (v === null || v === undefined || v === '') return null
    const n = typeof v === 'number' ? v : Number(String(v).replace(/\s|R\$/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'))
    if (!Number.isFinite(n) || n < 0 || n > 1_000_000) {
      ctx.addIssue({ code: 'custom', message: 'Valor inválido' })
      return z.NEVER
    }
    return Math.round(n * 100) / 100
  })

export const uuid = z.uuid('Identificador inválido')

const httpUrl = z
  .string()
  .trim()
  .max(1000)
  .optional()
  .nullable()
  .transform((v, ctx) => {
    if (!v) return null
    const withProto = /^https?:\/\//i.test(v) ? v : `https://${v}`
    try {
      const u = new URL(withProto)
      if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error()
      return u.toString()
    } catch {
      ctx.addIssue({ code: 'custom', message: 'Link inválido' })
      return z.NEVER
    }
  })

export const wishlistItemSchema = z.object({
  id: uuid.optional().nullable(),
  name: trimmed(120).min(1, 'Diz pelo menos o nome do presente!'),
  url: httpUrl,
  size: optionalText(40),
  color: optionalText(40),
  approxPrice: money,
  notes: optionalText(500),
  categoryId: uuid.optional().nullable().or(z.literal('').transform(() => null)),
  removePhoto: z.boolean().optional(),
})
export type WishlistItemInput = z.input<typeof wishlistItemSchema>

export const dontWantSchema = z.object({ dontWant: optionalText(1000) })

export const attendanceSchema = z.object({
  status: z.enum(['yes', 'no', 'maybe']),
  companions: z.coerce.number().int().min(0).max(20).default(0),
  note: optionalText(300),
})

export const menuCourses = ['entradas', 'principais', 'acompanhamentos', 'sobremesas', 'bebidas'] as const
export const menuItemSchema = z.object({
  id: uuid.optional().nullable(),
  course: z.enum(menuCourses),
  name: trimmed(120).min(1, 'Qual é o prato?'),
  responsibleParticipantId: uuid.optional().nullable().or(z.literal('').transform(() => null)),
  responsibleName: optionalText(80),
  notes: optionalText(300),
})

const phoneSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((v, ctx) => {
    if (!v) return null
    let d = v.replace(/\D/g, '')
    if (d.length === 10 || d.length === 11) d = `55${d}`
    if (d.length < 12 || d.length > 15) {
      ctx.addIssue({ code: 'custom', message: 'Telefone inválido (use DDD + número)' })
      return z.NEVER
    }
    return d
  })

export const participantSchema = z.object({
  id: uuid.optional().nullable(),
  name: trimmed(80).min(1, 'Nome é obrigatório'),
  nickname: optionalText(40),
  phone: phoneSchema,
  categoryIds: z.array(uuid).default([]),
})

export const categorySchema = z
  .object({
    id: uuid.optional().nullable(),
    name: trimmed(60).min(1, 'Dá um nome pra modalidade'),
    kind: z.enum(['bem', 'onca', 'tradicional', 'custom']),
    description: optionalText(500),
    rules: optionalText(2000),
    minValue: money,
    maxValue: money,
    color: z.enum(['red', 'green', 'gold', 'pine']),
    forbidReciprocal: z.boolean().default(false),
  })
  .refine((v) => v.minValue === null || v.maxValue === null || v.minValue <= v.maxValue, {
    message: 'O mínimo não pode ser maior que o máximo',
    path: ['maxValue'],
  })

export const restrictionSchema = z
  .object({
    categoryId: uuid.optional().nullable().or(z.literal('').transform(() => null)),
    giverId: uuid,
    receiverId: uuid,
    bidirectional: z.boolean().default(false),
    note: optionalText(200),
  })
  .refine((v) => v.giverId !== v.receiverId, { message: 'Ninguém tira a si mesmo, relaxa.', path: ['receiverId'] })

const timeSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((v, ctx) => {
    if (!v) return null
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) {
      ctx.addIssue({ code: 'custom', message: 'Horário inválido (HH:MM)' })
      return z.NEVER
    }
    return v
  })

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida')

export const eventSchema = z.object({
  name: trimmed(80).min(1),
  edition: trimmed(40).min(1, 'Qual edição?'),
  eventDate: dateSchema,
  eventTime: timeSchema,
  locationName: optionalText(120),
  address: optionalText(300),
  mapsUrl: httpUrl,
  mainSlogan: trimmed(200).min(1),
  secondarySlogan: trimmed(200).min(1),
  welcomeTitle: trimmed(80).min(1),
  welcomeMessage: trimmed(600).min(1),
  rules: z.array(trimmed(300)).max(30).default([]).transform((a) => a.filter(Boolean)),
  giftValueNotes: optionalText(1000),
  wishlistDeadline: dateSchema.optional().nullable().or(z.literal('').transform(() => null)),
  forbidRepeatAcrossCategories: z.boolean().default(false),
  features: z.object({
    menu: z.boolean(),
    gallery: z.boolean(),
    sounds: z.boolean(),
    music: z.boolean(),
    confetti: z.boolean(),
  }),
  animationSettings: z.object({
    revealSpeed: z.enum(['fast', 'normal', 'dramatic']),
  }),
  inviteMessage: trimmed(1500).min(1).refine((v) => v.includes('{link}'), 'A mensagem precisa ter {link}'),
  reminderMessage: trimmed(1500).min(1).refine((v) => v.includes('{link}'), 'A mensagem precisa ter {link}'),
})
export type EventInput = z.input<typeof eventSchema>

export const newEditionSchema = z.object({
  edition: trimmed(40).min(1, 'Qual edição?'),
  eventDate: dateSchema,
  copyFrom: uuid.optional().nullable().or(z.literal('').transform(() => null)),
  copyParticipants: z.boolean().default(true),
  copyCategories: z.boolean().default(true),
  activate: z.boolean().default(true),
})

const gifText = z
  .string()
  .trim()
  .max(60, 'Máximo de 60 caracteres')
  .refine((v) => !/\{(?!nome\}|apelido\}|edicao\})\w+\}/.test(v), 'Use só {nome}, {apelido} ou {edicao}')

export const gifSettingsSchema = z.object({
  headline: gifText.min(1, 'Escreva a frase da faixa'),
  kicker: gifText.min(1, 'Escreva a frase da placa'),
})

/** Frases por participante: vazio = usar a padrão do evento. */
export const participantGifSchema = z.object({
  headline: gifText.optional().nullable().transform((v) => (v ? v : null)),
  kicker: gifText.optional().nullable().transform((v) => (v ? v : null)),
})

export const messageSchema = z.object({
  kind: z.enum(['suspense', 'reveal', 'invite', 'wishlist_saved', 'empty_wishlist', 'menu', 'home']),
  text: trimmed(300).min(1, 'Escreve a frase!'),
})

export const familyPhotoMetaSchema = z.object({
  id: uuid,
  caption: optionalText(200),
  year: z.coerce.number().int().min(1900).max(2100).optional().nullable().or(z.literal('').transform(() => null)),
  sticker: optionalText(40),
})

/** Converte FormData em objeto simples (para validar com Zod). */
export function formToObject(fd: FormData): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [k, v] of fd.entries()) {
    if (v instanceof File) continue
    if (k.endsWith('[]')) {
      const key = k.slice(0, -2)
      const arr = (out[key] as unknown[] | undefined) ?? []
      arr.push(v)
      out[key] = arr
    } else out[k] = v
  }
  return out
}

export function firstError(err: z.ZodError): string {
  return err.issues[0]?.message ?? 'Dados inválidos'
}
