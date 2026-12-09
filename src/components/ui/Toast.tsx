'use client'
import { createContext, useCallback, useContext, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'

type Tone = 'success' | 'error' | 'info'
interface ToastItem {
  id: number
  text: string
  tone: Tone
}

const Ctx = createContext<(text: string, tone?: Tone) => void>(() => {})

export function useToast() {
  return useContext(Ctx)
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const push = useCallback((text: string, tone: Tone = 'success') => {
    const id = Date.now() + Math.random()
    setItems((s) => [...s.slice(-2), { id, text, tone }])
    setTimeout(() => setItems((s) => s.filter((i) => i.id !== id)), tone === 'error' ? 7000 : 4500)
  }, [])
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4" role="status" aria-live="polite">
        <AnimatePresence>
          {items.map((t) => (
            <motion.div
              key={t.id}
              initial={{ y: 40, opacity: 0, rotate: -3 }}
              animate={{ y: 0, opacity: 1, rotate: -1 }}
              exit={{ y: 20, opacity: 0 }}
              className={`pointer-events-auto max-w-md rounded-2xl border-[3px] border-tinta px-5 py-3 font-round text-lg font-semibold shadow-[4px_4px_0_0_#2A1A14] ${
                t.tone === 'error' ? 'bg-natal text-creme' : t.tone === 'info' ? 'bg-dourado text-tinta' : 'bg-alegre text-white'
              }`}
            >
              {t.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  )
}
