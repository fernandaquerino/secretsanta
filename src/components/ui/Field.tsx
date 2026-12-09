import { cn } from '@/lib/cn'

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} role="alert" className="mt-1 font-round font-semibold text-natal">
      {message}
    </p>
  )
}

/** Label + controle + dica + erro, com ligações ARIA. */
export function Field({
  id,
  label,
  hint,
  error,
  children,
  className,
}: {
  id: string
  label: React.ReactNode
  hint?: React.ReactNode
  error?: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn('w-full', className)}>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="mt-1 text-base text-tinta/70">
          {hint}
        </p>
      ) : null}
      <FieldError id={`${id}-error`} message={error} />
    </div>
  )
}

export function Toggle({
  id,
  label,
  checked,
  onChange,
  hint,
}: {
  id: string
  label: React.ReactNode
  checked: boolean
  onChange: (v: boolean) => void
  hint?: React.ReactNode
}) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start gap-3 rounded-2xl border-[3px] border-tinta bg-white p-3">
      <input id={id} type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span
        aria-hidden
        className="relative mt-0.5 inline-block h-8 w-14 shrink-0 rounded-full border-[3px] border-tinta bg-creme-escuro transition peer-checked:bg-alegre peer-focus-visible:outline peer-focus-visible:outline-4 peer-focus-visible:outline-dourado after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:border-2 after:border-tinta after:bg-white after:transition peer-checked:after:translate-x-6"
      />
      <span>
        <span className="font-round text-lg font-bold">{label}</span>
        {hint ? <span className="block text-base text-tinta/70">{hint}</span> : null}
      </span>
    </label>
  )
}
