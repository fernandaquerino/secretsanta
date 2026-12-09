/** Flocos e confetes caindo (decorativo, leve, sem JS). */
export function Snow({ count = 18, confetti = false }: { count?: number; confetti?: boolean }) {
  const colors = ['#B52C36', '#E8BF67', '#438A57', '#FFFFFF']
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden motion-reduce:hidden">
      {Array.from({ length: count }).map((_, i) => {
        const left = (i * 37) % 100
        const dur = 9 + ((i * 7) % 9)
        const delay = -((i * 13) % 17)
        const size = 6 + ((i * 5) % 8)
        return (
          <span
            key={i}
            className="absolute top-0 block animate-fall"
            style={{
              left: `${left}%`,
              animationDuration: `${dur}s`,
              animationDelay: `${delay}s`,
              width: size,
              height: confetti ? size / 2 : size,
              borderRadius: confetti ? 2 : 999,
              background: confetti ? colors[i % colors.length] : 'rgba(255,255,255,0.85)',
              boxShadow: confetti ? undefined : '0 0 2px rgba(42,26,20,0.35)',
            }}
          />
        )
      })}
    </div>
  )
}
