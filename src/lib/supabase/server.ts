import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { env } from '@/lib/env'

/** Cliente de autenticação do admin (anon key + cookies de sessão do Supabase Auth). */
export async function authClient() {
  const cookieStore = await cookies()
  const e = env()
  return createServerClient(e.NEXT_PUBLIC_SUPABASE_URL, e.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        try {
          for (const { name, value, options } of toSet) cookieStore.set(name, value, options)
        } catch {
          // chamado de Server Component: o proxy cuida do refresh
        }
      },
    },
  })
}
