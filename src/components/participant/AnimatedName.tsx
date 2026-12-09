'use client'
import { motion, useReducedMotion } from 'motion/react'

/** Nome surgindo letra por letra (pulinho + giro), como letreiro acendendo. */
export function AnimatedName({ text, delay = 0 }: { text: string; delay?: number }) {
  const reduce = !!useReducedMotion()
  if (reduce) return <>{text}</>
  return (
    <span className="inline-block">
      <span className="sr-only">{text}</span>
      {Array.from(text).map((ch, i) => (
        <motion.span
          key={`${ch}-${i}`}
          aria-hidden
          className="inline-block whitespace-pre"
          initial={{ opacity: 0, y: 26, rotate: -18, scale: 0.4 }}
          animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 420, damping: 14, delay: delay + i * 0.055 }}
        >
          {ch}
        </motion.span>
      ))}
    </span>
  )
}
