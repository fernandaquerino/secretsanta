'use client'
/** Mini comemoração com confete (respeita "reduzir movimento"). */
export async function celebrate(kind: 'small' | 'big' = 'small') {
  if (typeof window === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  const confetti = (await import('canvas-confetti')).default
  const colors = ['#B52C36', '#E8BF67', '#438A57', '#FFF0D5', '#FFD27A']
  confetti({
    particleCount: kind === 'big' ? 140 : 60,
    spread: kind === 'big' ? 100 : 70,
    startVelocity: kind === 'big' ? 50 : 35,
    origin: { y: 0.7 },
    colors,
    shapes: ['circle', 'square', 'star'],
    disableForReducedMotion: true,
    zIndex: 90,
  })
}
