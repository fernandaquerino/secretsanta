'use client'
import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'motion/react'
import { GIF, renderFrame, type SceneLayers } from '@/gif/scene'
import { cn } from '@/lib/cn'

/** Prévia animada: desenha exatamente os mesmos quadros do GIF, a 12 fps. */
export function GifPreview({ layers, className, label }: { layers: SceneLayers<HTMLCanvasElement> | null; className?: string; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const reduce = !!useReducedMotion()
  useEffect(() => {
    const c = ref.current
    if (!c || !layers) return
    const ctx = c.getContext('2d')
    if (!ctx) return
    let frame = 0
    renderFrame(ctx, 6, layers)
    if (reduce) return
    const id = setInterval(() => {
      frame = (frame + 1) % GIF.frames
      renderFrame(ctx, frame, layers)
    }, GIF.delayMs)
    return () => clearInterval(id)
  }, [layers, reduce])
  return (
    <canvas
      ref={ref}
      width={GIF.size}
      height={GIF.size}
      role="img"
      aria-label={label}
      className={cn('aspect-square w-full rounded-2xl border-4 border-tinta bg-noite shadow-[5px_5px_0_0_#2A1A14]', className)}
    />
  )
}
