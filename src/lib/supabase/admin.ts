import 'server-only'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { env } from '@/lib/env'

let client: SupabaseClient | null = null

/**
 * Cliente com a service role — SOMENTE no servidor.
 * O import de 'server-only' quebra o build se alguém tentar usar no browser.
 */
export function db(): SupabaseClient {
  if (client) return client
  const e = env()
  client = createClient(e.NEXT_PUBLIC_SUPABASE_URL, e.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { 'x-querinoel': 'server' } },
  })
  return client
}

export function bucket() {
  return db().storage.from(env().STORAGE_BUCKET)
}
