'use client'
import { useActionState } from 'react'
import { loginAction } from '../actions/auth'

export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginAction, null)
  return (
    <form action={formAction} className="mt-6 space-y-4">
      <label className="block">
        <span className="field-label">E-mail</span>
        <input name="email" type="email" autoComplete="username" required className="field" />
      </label>
      <label className="block">
        <span className="field-label">Senha</span>
        <input name="password" type="password" autoComplete="current-password" required className="field" />
      </label>
      {state?.error ? (
        <p role="alert" className="rounded-xl border-[3px] border-natal bg-natal/10 p-3 font-round font-semibold text-natal">
          {state.error}
        </p>
      ) : null}
      <button type="submit" className="btn btn-red w-full" disabled={pending}>
        {pending ? 'Conferindo…' : 'Entrar 🎅'}
      </button>
    </form>
  )
}
