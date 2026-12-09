'use client'
import { MotionConfig, motion } from 'motion/react'

/** Respeita "reduzir movimento" do sistema em todas as animações Motion. */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>
}

/** Entrada suave ao aparecer na tela. */
export function FadeIn({ children, delay = 0, className, y = 24 }: { children: React.ReactNode; delay?: number; className?: string; y?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ type: 'spring', stiffness: 140, damping: 18, delay }}
    >
      {children}
    </motion.div>
  )
}

/** "Carimbo" que cai girando — para nomes e adesivos. */
export function StickerDrop({ children, delay = 0, rotate = -3, className }: { children: React.ReactNode; delay?: number; rotate?: number; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, scale: 1.6, rotate: rotate - 14 }}
      animate={{ opacity: 1, scale: 1, rotate }}
      transition={{ type: 'spring', stiffness: 260, damping: 16, delay }}
    >
      {children}
    </motion.div>
  )
}
