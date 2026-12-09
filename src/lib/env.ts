import 'server-only'
import { z } from 'zod'

const base64Key = z
  .string()
  .min(1)
  .refine((v) => Buffer.from(v, 'base64').length === 32, 'precisa ser 32 bytes em base64 (rode `npm run secrets`)')

const schema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
  APP_URL: z.url(),
  TOKEN_PEPPER: base64Key,
  TOKEN_ENCRYPTION_KEY: base64Key,
  ADMIN_EMAILS: z.string().default(''),
  STORAGE_BUCKET: z.string().default('querinoel-private'),
})

export type ServerEnv = z.infer<typeof schema>

let cached: ServerEnv | null = null

/** Variáveis de ambiente do servidor, validadas na primeira leitura. */
export function env(): ServerEnv {
  if (cached) return cached
  const parsed = schema.safeParse(process.env)
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n')
    throw new Error(`Configuração inválida do QUERINOEL. Confira o .env:\n${issues}`)
  }
  cached = parsed.data
  return cached
}

export function adminEmailAllowlist(): string[] {
  return env()
    .ADMIN_EMAILS.split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
}
