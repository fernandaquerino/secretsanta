/** Elementos decorativos inspirados nas caricaturas e na capa da família. */
import { cn } from '@/lib/cn'

/** Laço vermelho de presente (topo de placas, molduras e caixas). */
export function Bow({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 70" className={className} aria-hidden>
      <defs>
        <linearGradient id="bow-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E0434E" />
          <stop offset="1" stopColor="#8A1F28" />
        </linearGradient>
      </defs>
      <g stroke="#5c141b" strokeWidth="3" strokeLinejoin="round" fill="url(#bow-g)">
        <path d="M60 32 C 30 -2, 2 10, 14 34 C 22 50, 44 42, 60 32 Z" />
        <path d="M60 32 C 90 -2, 118 10, 106 34 C 98 50, 76 42, 60 32 Z" />
        <path d="M54 36 L 36 68 L 48 64 L 52 70 L 60 40 Z" />
        <path d="M66 36 L 84 68 L 72 64 L 68 70 L 60 40 Z" />
        <ellipse cx="60" cy="33" rx="11" ry="10" />
      </g>
      <path d="M22 22 C 30 14, 44 18, 52 28" stroke="#fff" strokeOpacity=".35" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  )
}

/** Traços de "pop" de história em quadrinhos, como nas caricaturas. */
export function PopMarks({ className, flip = false }: { className?: string; flip?: boolean }) {
  return (
    <svg viewBox="0 0 60 60" className={cn(className, flip && '-scale-x-100')} aria-hidden>
      <g stroke="#2A1A14" strokeWidth="9" strokeLinecap="round">
        <path d="M30 6 L 34 22" />
        <path d="M8 22 L 22 32" />
        <path d="M6 48 L 22 46" />
      </g>
      <g stroke="#FFD24A" strokeWidth="5" strokeLinecap="round">
        <path d="M30 6 L 34 22" />
        <path d="M8 22 L 22 32" />
        <path d="M6 48 L 22 46" />
      </g>
    </svg>
  )
}

/** Luzinhas desfocadas que piscam devagar (decorativo, sem JS). */
export function Bokeh({ count = 16, className }: { count?: number; className?: string }) {
  const tones = ['255 210 122', '255 186 96', '255 232 170', '240 140 90', '232 191 103']
  return (
    <div aria-hidden className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)}>
      {Array.from({ length: count }).map((_, i) => {
        const size = 18 + ((i * 37) % 70)
        return (
          <span
            key={i}
            className="absolute animate-twinkle rounded-full"
            style={{
              left: `${(i * 53) % 100}%`,
              top: `${(i * 29 + 7) % 100}%`,
              width: size,
              height: size,
              background: `radial-gradient(circle, rgb(${tones[i % tones.length]} / 0.85) 0%, rgb(${tones[i % tones.length]} / 0.25) 45%, transparent 70%)`,
              animationDelay: `${(i % 7) * 0.45}s`,
              animationDuration: `${2.2 + (i % 5) * 0.6}s`,
            }}
          />
        )
      })}
    </div>
  )
}

/** Placa de madeira com letreiro dourado e laço — eco do letreiro da capa. */
export function WoodenSign({
  children,
  kicker,
  className,
  as: Tag = 'div',
}: {
  children: React.ReactNode
  kicker?: React.ReactNode
  className?: string
  as?: 'div' | 'h1' | 'h2'
}) {
  return (
    <div className={cn('relative mx-auto inline-block px-2 pt-6', className)}>
      <Bow className="absolute left-1/2 top-0 z-10 w-20 -translate-x-1/2" />
      <Tag className="wood relative block rounded-[1.4rem] px-7 pb-3 pt-4 text-center">
        {kicker ? <span className="block font-round text-sm font-bold uppercase tracking-[0.2em] text-dourado">{kicker}</span> : null}
        <span className="gold-script block text-4xl leading-tight sm:text-5xl">{children}</span>
      </Tag>
    </div>
  )
}

/** Raios de luz girando atrás do destaque (revelação). */
export function LightRays({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn('pointer-events-none absolute left-1/2 top-1/2 aspect-square w-[160%] -translate-x-1/2 -translate-y-1/2 animate-spin-slow rounded-full opacity-70 motion-reduce:animate-none', className)}
      style={{
        background:
          'repeating-conic-gradient(from 0deg, rgb(255 214 130 / 0.55) 0deg 9deg, transparent 9deg 22deg)',
        maskImage: 'radial-gradient(circle, #000 25%, transparent 68%)',
        WebkitMaskImage: 'radial-gradient(circle, #000 25%, transparent 68%)',
      }}
    />
  )
}
