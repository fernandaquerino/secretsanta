import { cn } from '@/lib/cn'
import { PopMarks } from './Decor'

/**
 * Caricatura natalina em moldura de adesivo (contorno branco), com o nome
 * "bordado" numa fita. Quando a arte ainda não foi cadastrada, mostra um
 * gorro festivo com a inicial — nunca uma imagem fixa no código.
 */
export function Caricature({
  src,
  name,
  showName = true,
  size = 'md',
  sway = false,
  pop = false,
  rotate = -2,
  className,
  priority = false,
}: {
  src: string | null
  name: string
  showName?: boolean
  size?: 'sm' | 'md' | 'lg' | 'xl'
  sway?: boolean
  pop?: boolean
  rotate?: number
  className?: string
  priority?: boolean
}) {
  const w = { sm: 'w-20', md: 'w-40', lg: 'w-60', xl: 'w-72 sm:w-80' }[size]
  return (
    <figure className={cn('relative inline-flex flex-col items-center', w, className)}>
      {pop ? (
        <>
          <PopMarks className="absolute -left-6 -top-3 z-10 w-12" />
          <PopMarks className="absolute -right-6 -top-3 z-10 w-12" flip />
        </>
      ) : null}
      <div className={cn('sticker-frame w-full', sway && 'animate-sway motion-reduce:animate-none')} style={{ rotate: `${rotate}deg` }}>
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt={`Caricatura natalina de ${name}`}
            className="aspect-square w-full bg-creme-escuro object-cover"
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
          />
        ) : (
          <CaricaturePlaceholder name={name} />
        )}
      </div>
      {showName ? (
        <figcaption className="relative z-10 -mt-5 max-w-full rotate-[-2deg] rounded-full border-[3px] border-tinta bg-creme px-4 py-0.5 shadow-[3px_3px_0_0_#2A1A14]">
          <span className={cn('apron-script block truncate leading-tight', size === 'sm' ? 'text-lg' : 'text-2xl sm:text-3xl')}>{name}</span>
        </figcaption>
      ) : null}
    </figure>
  )
}

function CaricaturePlaceholder({ name }: { name: string }) {
  return (
    <div role="img" aria-label={`${name} ainda sem caricatura`} className="velvet relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-[calc(1.75rem-7px)]">
      <svg viewBox="0 0 100 80" className="absolute left-1/2 top-[6%] w-1/2 -translate-x-1/2" aria-hidden>
        <path d="M10 62 Q 30 8 70 10 Q 92 12 92 40 Q 80 30 72 34 Q 76 48 90 62 Z" fill="#8A1F28" stroke="#2A1A14" strokeWidth="4" />
        <circle cx="90" cy="44" r="9" fill="#fff" stroke="#2A1A14" strokeWidth="4" />
        <rect x="4" y="56" width="90" height="18" rx="9" fill="#fff" stroke="#2A1A14" strokeWidth="4" />
      </svg>
      <span className="mt-[30%] font-display text-[4.5rem] leading-none text-creme" style={{ textShadow: '3px 3px 0 #2A1A14' }}>
        {name.trim().charAt(0).toUpperCase() || '?'}
      </span>
    </div>
  )
}
