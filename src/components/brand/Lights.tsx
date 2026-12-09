import { cn } from '@/lib/cn'

const COLORS = ['#B52C36', '#E8BF67', '#438A57', '#5DA9E9', '#F28C9B']

/** Pisca-pisca decorativo (CSS puro; desliga com movimento reduzido). */
export function Lights({ count = 14, className }: { count?: number; className?: string }) {
  return (
    <div aria-hidden className={cn('pointer-events-none relative h-12 w-full overflow-hidden', className)}>
      <svg className="absolute inset-x-0 top-0 h-6 w-full" preserveAspectRatio="none" viewBox="0 0 100 10">
        <path d={wirePath(count)} fill="none" stroke="#2A1A14" strokeWidth="0.6" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="absolute inset-x-0 top-0 flex justify-around">
        {Array.from({ length: count }).map((_, i) => (
          <span key={i} className="flex flex-col items-center" style={{ marginTop: i % 2 ? 10 : 4 }}>
            <span className="h-2 w-2.5 rounded-sm bg-tinta" />
            <span
              className="block h-6 w-4 animate-blink rounded-full border-2 border-tinta"
              style={{
                background: COLORS[i % COLORS.length],
                animationDelay: `${(i % 3) * 0.4}s`,
                boxShadow: `0 0 14px 2px ${COLORS[i % COLORS.length]}`,
              }}
            />
          </span>
        ))}
      </div>
    </div>
  )
}

function wirePath(count: number) {
  let d = 'M0 2'
  for (let i = 0; i < count; i++) {
    const x1 = ((i + 0.5) / count) * 100
    const x2 = ((i + 1) / count) * 100
    d += ` Q ${x1} ${i % 2 ? 9 : 5} ${x2} 2`
  }
  return d
}
