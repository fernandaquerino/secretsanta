'use client'
import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'motion/react'
import { drawSnow, drawSparkles } from '@/gif/scene'
import { cn } from '@/lib/cn'

/** Neve + partículas douradas (mesmo desenho dos GIFs), atrás do conteúdo. */
export function AmbientParticles({ className, density = 1 }: { className?: string; density?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const reduce = !!useReducedMotion()
  useEffect(() => {
    const c = ref.current
    if (!c || reduce) return
    const ctx = c.getContext('2d')
    if (!ctx) return
    let raf = 0
    let last = 0
    const start = performance.now()
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      c.width = Math.round(c.clientWidth * dpr)
      c.height = Math.round(c.clientHeight * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(c)
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      if (now - last < 33) return // ~30 fps é suficiente e poupa bateria
      last = now
      const w = c.clientWidth
      const h = c.clientHeight
      const p = ((now - start) / 9000) % 1
      ctx.clearRect(0, 0, w, h)
      drawSparkles(ctx, p, w, h, Math.round(34 * density), 21)
      drawSnow(ctx, p, w, h, Math.round(60 * density), 7)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [reduce, density])
  if (reduce) return null
  return <canvas ref={ref} aria-hidden className={cn('pointer-events-none absolute inset-0 h-full w-full', className)} />
}
