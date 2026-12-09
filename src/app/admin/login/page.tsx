import { redirect } from 'next/navigation'
import { getAdmin } from '@/lib/server/admin-auth'
import { Logo } from '@/components/brand/Logo'
import { Lights } from '@/components/brand/Lights'
import { Bokeh } from '@/components/brand/Decor'
import { LoginForm } from './LoginForm'

export const metadata = { title: 'Central de Comando da Farofa' }
export const dynamic = 'force-dynamic'

export default async function AdminLogin() {
  if (await getAdmin().catch(() => null)) redirect('/admin')
  return (
    <main className="bokeh relative flex min-h-dvh overflow-hidden flex-col items-center justify-center px-5 py-10">
      <Bokeh />
      <Lights className="absolute inset-x-0 top-0" />
      <Logo size="lg" className="relative" />
      <div className="card relative mt-10 w-full max-w-md p-6">
        <h1 className="font-display text-3xl text-natal">Central de Comando da Farofa</h1>
        <p className="mt-1 text-lg">Acesso restrito à organização. Familiar curioso, pode voltar. 👀</p>
        <LoginForm />
      </div>
    </main>
  )
}
