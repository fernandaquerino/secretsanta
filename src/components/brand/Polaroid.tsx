import { cn } from '@/lib/cn'

/** Moldura Polaroid com fita adesiva e legenda escrita à mão. */
export function Polaroid({
  src,
  alt,
  caption,
  rotate = -2,
  sticker,
  className,
  imgClassName,
}: {
  src: string | null
  alt: string
  caption?: string | null
  rotate?: number
  sticker?: string | null
  className?: string
  imgClassName?: string
}) {
  return (
    <figure className={cn('polaroid relative', className)} style={{ transform: `rotate(${rotate}deg)` }}>
      <span aria-hidden className="absolute -top-3 left-1/2 h-6 w-20 -translate-x-1/2 rotate-[-4deg] bg-dourado/70 shadow-sm" />
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} className={cn('aspect-square w-full bg-creme-escuro object-cover', imgClassName)} loading="lazy" />
      ) : (
        <div className={cn('flex aspect-square w-full items-center justify-center bg-creme-escuro text-6xl', imgClassName)} role="img" aria-label={alt}>
          🎄
        </div>
      )}
      {caption ? <figcaption className="absolute inset-x-2 bottom-2 truncate text-center font-round text-lg font-semibold">{caption}</figcaption> : null}
      {sticker ? (
        <span className="sticker absolute -right-3 -top-3 rotate-12 bg-natal text-sm text-creme">{sticker}</span>
      ) : null}
    </figure>
  )
}
