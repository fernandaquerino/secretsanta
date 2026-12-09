'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { authClient } from '@/lib/supabase/server'
import { getAdmin } from '@/lib/server/admin-auth'
import { rateLimit } from '@/lib/server/rate-limit'
import { AppError } from '@/lib/server/errors'

const loginSchema = z.object({ email: z.email('E-mail inválido'), password: z.string().min(6, 'Senha muito curta') })

export async function loginAction(_prev: { error?: string } | null, fd: FormData): Promise<{ error?: string }> {
  try {
    await rateLimit('adminLogin')
  } catch (e) {
    return { error: e instanceof AppError ? e.userMessage : 'Tente mais tarde.' }
  }
  const parsed = loginSchema.safeParse({ email: fd.get('email'), password: fd.get('password') })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message }
  const supabase = await authClient()
  const { error } = await supabase.auth.signInWithPassword(parsed.data)
  if (error) return { error: 'E-mail ou senha errados. O duende da segurança está de olho.' }
  const admin = await getAdmin()
  if (!admin) {
    await supabase.auth.signOut()
    return { error: 'Essa conta não tem acesso à Central de Comando da Farofa.' }
  }
  redirect('/admin')
}

export async function logoutAction() {
  const supabase = await authClient()
  await supabase.auth.signOut()
  redirect('/admin/login')
}
