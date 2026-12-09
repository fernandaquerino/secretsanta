'use client'
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'

interface ConfirmOptions {
  title: string
  body?: React.ReactNode
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'danger' | 'normal'
  /** exige digitar esta palavra para confirmar (ações perigosas) */
  typeToConfirm?: string
}

const Ctx = createContext<(o: ConfirmOptions) => Promise<boolean>>(async () => false)

export function useConfirm() {
  return useContext(Ctx)
}

/** Diálogo de confirmação acessível (usa <dialog> nativo). */
export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const resolver = useRef<((v: boolean) => void) | null>(null)
  const [opts, setOpts] = useState<ConfirmOptions | null>(null)
  const [typed, setTyped] = useState('')

  const confirm = useCallback((o: ConfirmOptions) => {
    setOpts(o)
    setTyped('')
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve
    })
  }, [])

  useEffect(() => {
    if (opts && ref.current && !ref.current.open) ref.current.showModal()
  }, [opts])

  const close = (v: boolean) => {
    ref.current?.close()
    resolver.current?.(v)
    resolver.current = null
    setOpts(null)
  }

  const blocked = !!opts?.typeToConfirm && typed.trim().toUpperCase() !== opts.typeToConfirm.toUpperCase()

  return (
    <Ctx.Provider value={confirm}>
      {children}
      <dialog
        ref={ref}
        onCancel={(e) => {
          e.preventDefault()
          close(false)
        }}
        className="m-auto w-[min(92vw,30rem)] rounded-3xl border-4 border-tinta bg-creme p-0 shadow-[8px_8px_0_0_#2A1A14] backdrop:bg-tinta/60"
        aria-labelledby="confirm-title"
      >
        {opts ? (
          <div className="p-6">
            <h2 id="confirm-title" className="font-display text-3xl text-natal">
              {opts.title}
            </h2>
            {opts.body ? <div className="mt-3 space-y-2 text-lg">{opts.body}</div> : null}
            {opts.typeToConfirm ? (
              <label className="mt-4 block">
                <span className="field-label">
                  Digite <strong>{opts.typeToConfirm}</strong> para confirmar
                </span>
                <input className="field" value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus />
              </label>
            ) : null}
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button type="button" className="btn btn-cream" onClick={() => close(false)} autoFocus={!opts.typeToConfirm}>
                {opts.cancelLabel ?? 'Melhor não'}
              </button>
              <button type="button" disabled={blocked} className={`btn ${opts.tone === 'danger' ? 'btn-red' : 'btn-green'}`} onClick={() => close(true)}>
                {opts.confirmLabel ?? 'Confirmar'}
              </button>
            </div>
          </div>
        ) : null}
      </dialog>
    </Ctx.Provider>
  )
}
