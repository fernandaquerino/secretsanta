import 'server-only'
import { cache } from 'react'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { authClient } from '@/lib/supabase/server'
import { db } from '@/lib/supabase/admin'
import { adminEmailAllowlist } from '@/lib/env'
import { AppError } from './errors'
import { toEvent } from './mappers'
import type { EventRecord } from '@/lib/types'

export interface AdminSession {
  userId: string
  email: string
}

/**
 * Verifica o usuário do Supabase Auth E a tabela admin_users.
 * Bootstrap: e-mails em ADMIN_EMAILS viram admin no primeiro login.
 */
export const getAdmin = cache(async (): Promise<AdminSession | null> => {
  const supabase = await authClient()
  const { data } = await supabase.auth.getUser()
  const user = data.user
  if (!user?.email) return null

  const { data: row } = await db().from('admin_users').select('user_id').eq('user_id', user.id).maybeSingle()
  if (row) return { userId: user.id, email: user.email }

  if (adminEmailAllowlist().includes(user.email.toLowerCase())) {
    const { error } = await db().from('admin_users').insert({ user_id: user.id, email: user.email })
    if (!error || error.code === '23505') return { userId: user.id, email: user.email }
  }
  return null
})

export async function requireAdminPage(): Promise<AdminSession> {
  const a = await getAdmin()
  if (!a) redirect('/admin/login')
  return a
}

export async function requireAdmin(): Promise<AdminSession> {
  const a = await getAdmin()
  if (!a) throw new AppError('FORBIDDEN', 'Área restrita à Central de Comando da Farofa.', 403)
  return a
}

export const ADMIN_EVENT_COOKIE = 'qn_admin_event'

/** Edição que o admin está gerenciando: cookie > ativa > mais recente. */
export const getAdminEvent = cache(async (): Promise<EventRecord | null> => {
  const store = await cookies()
  const chosen = store.get(ADMIN_EVENT_COOKIE)?.value
  if (chosen && /^[0-9a-f-]{36}$/i.test(chosen)) {
    const { data } = await db().from('events').select('*').eq('id', chosen).maybeSingle()
    if (data) return toEvent(data)
  }
  const { data: active } = await db().from('events').select('*').eq('is_active', true).maybeSingle()
  if (active) return toEvent(active)
  const { data: latest } = await db().from('events').select('*').order('created_at', { ascending: false }).limit(1).maybeSingle()
  return latest ? toEvent(latest) : null
})

export async function requireAdminEvent(): Promise<EventRecord> {
  const ev = await getAdminEvent()
  if (!ev) throw new AppError('NO_EVENT', 'Crie uma edição do QUERINOEL primeiro.', 400)
  return ev
}
