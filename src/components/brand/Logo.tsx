import { cn } from '@/lib/cn'

/** Logotipo tipográfico QUERINOEL com gorro no "Q" e estrelinhas. */
export function Logo({
  size = 'md',
  className,
  tone = 'light',
  edition,
}: {
  size?: 'sm' | 'md' | 'lg' | 'xl'
  className?: string
  tone?: 'light' | 'dark'
  /** ex.: "2026" — vem da edição cadastrada, nunca fixo */
  edition?: string | null
}) {
  const text = { sm: 'text-3xl', md: 'text-5xl', lg: 'text-6xl sm:text-7xl', xl: 'text-6xl sm:text-8xl' }[size]
  const fill = tone === 'light' ? 'text-creme' : 'text-natal'
  return (
    <div role="img" className={cn('relative inline-flex select-none flex-col items-center', className)} aria-label={edition ? `QUERINOEL ${edition}` : 'QUERINOEL'}>
      <span aria-hidden className={cn('relative font-display leading-none tracking-wide', text, fill)}
        style={{ WebkitTextStroke: '0.06em #2A1A14', paintOrder: 'stroke fill', textShadow: '0.06em 0.07em 0 #2A1A14' }}>
        <span className="relative inline-block">
          Q
          <SantaHat className="absolute -left-[0.18em] -top-[0.55em] w-[0.95em] -rotate-12" />
        </span>
        UERIN
        <span className="relative inline-block">
          O
          <Star className="absolute -right-[0.15em] -top-[0.25em] w-[0.38em] animate-wiggle text-dourado" />
        </span>
        EL
      </span>
      <Star aria-hidden className="absolute -left-6 bottom-0 w-5 animate-bob text-dourado" />
      {edition ? (
        <span
          aria-hidden
          className={cn(
            'velvet relative -mt-1 rotate-[-3deg] rounded-full border-[3px] border-tinta px-4 font-display leading-snug text-creme shadow-[3px_3px_0_0_#2A1A14]',
            size === 'sm' ? 'hidden' : size === 'md' ? 'text-xl' : 'text-2xl sm:text-3xl',
          )}
        >
          {edition}
        </span>
      ) : null}
    </div>
  )
}

export function SantaHat({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 80" className={className} aria-hidden>
      <path d="M10 62 Q 30 8 70 10 Q 92 12 92 40 Q 80 30 72 34 Q 76 48 90 62 Z" fill="#B52C36" stroke="#2A1A14" strokeWidth="5" strokeLinejoin="round" />
      <circle cx="90" cy="44" r="10" fill="#fff" stroke="#2A1A14" strokeWidth="5" />
      <rect x="2" y="56" width="92" height="20" rx="10" fill="#fff" stroke="#2A1A14" strokeWidth="5" />
    </svg>
  )
}

export function Star({ className, ...rest }: { className?: string; 'aria-hidden'?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...rest} aria-hidden>
      <path d="M12 1.5l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.6 5.6 21.1 7 14l-5.3-5 7.2-.9z" fill="currentColor" stroke="#2A1A14" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  )
}
