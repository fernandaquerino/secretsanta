/** Ilustrações vetoriais no mesmo traço dos personagens (contorno de tinta). */

const INK = '#2A1A14'

export function GiftBox({ className, color = '#B52C36', ribbon = '#E8BF67', open = false }: { className?: string; color?: string; ribbon?: string; open?: boolean }) {
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden>
      <g stroke={INK} strokeWidth="6" strokeLinejoin="round">
        <rect x="30" y="90" width="140" height="100" rx="10" fill={color} />
        <rect x="88" y="90" width="24" height="100" fill={ribbon} />
        <g style={{ transform: open ? 'translate(30px,-70px) rotate(25deg)' : undefined, transformOrigin: '100px 80px', transition: 'transform .4s' }}>
          <rect x="20" y="62" width="160" height="34" rx="8" fill={color} />
          <rect x="88" y="62" width="24" height="34" fill={ribbon} />
          <path d="M100 62 C 70 10, 40 40, 70 60 Z" fill={ribbon} />
          <path d="M100 62 C 130 10, 160 40, 130 60 Z" fill={ribbon} />
          <circle cx="100" cy="60" r="10" fill={ribbon} />
        </g>
      </g>
      <g fill="rgba(255,240,213,0.55)">
        <circle cx="55" cy="120" r="6" /><circle cx="70" cy="160" r="6" /><circle cx="140" cy="125" r="6" /><circle cx="150" cy="165" r="6" />
      </g>
    </svg>
  )
}

export function SantaFace({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden>
      <g stroke={INK} strokeWidth="6" strokeLinejoin="round">
        <path d="M40 110 C 30 190, 170 190, 160 110 Z" fill="#fff" />
        <circle cx="100" cy="100" r="48" fill="#F2C09B" />
        <path d="M45 78 Q 70 10 140 18 Q 175 25 172 70 Q 155 55 148 62 Z" fill="#B52C36" />
        <circle cx="170" cy="74" r="13" fill="#fff" />
        <rect x="40" y="62" width="122" height="26" rx="13" fill="#fff" />
        <path d="M62 140 Q 100 112 138 140 Q 120 128 100 132 Q 80 128 62 140 Z" fill="#fff" />
        <circle cx="100" cy="118" r="10" fill="#E5242E" />
      </g>
      <circle cx="82" cy="104" r="5" fill={INK} /><circle cx="118" cy="104" r="5" fill={INK} />
      <circle cx="70" cy="118" r="7" fill="#F28C9B" opacity=".6" /><circle cx="130" cy="118" r="7" fill="#F28C9B" opacity=".6" />
    </svg>
  )
}

export function Turkey({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 160" className={className} aria-hidden>
      <g stroke={INK} strokeWidth="6" strokeLinejoin="round">
        <ellipse cx="100" cy="128" rx="92" ry="24" fill="#fff" />
        <ellipse cx="100" cy="96" rx="70" ry="44" fill="#A86B3C" />
        <path d="M40 90 L 18 60" strokeWidth="16" stroke={INK} strokeLinecap="round" />
        <path d="M40 90 L 18 60" strokeWidth="8" stroke="#FFF0D5" strokeLinecap="round" />
        <path d="M160 90 L 182 60" strokeWidth="16" stroke={INK} strokeLinecap="round" />
        <path d="M160 90 L 182 60" strokeWidth="8" stroke="#FFF0D5" strokeLinecap="round" />
      </g>
      <ellipse cx="80" cy="80" rx="22" ry="10" fill="#fff" opacity=".35" transform="rotate(-20 80 80)" />
    </svg>
  )
}

export function Panettone({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 170" className={className} aria-hidden>
      <g stroke={INK} strokeWidth="6" strokeLinejoin="round">
        <path d="M24 70 Q 80 -10 136 70 Z" fill="#C68642" />
        <rect x="24" y="66" width="112" height="90" rx="6" fill="#E8BF67" />
        <rect x="24" y="66" width="112" height="22" fill="#B52C36" />
      </g>
      <g fill="#8A1F28">
        <circle cx="50" cy="40" r="5" /><circle cx="90" cy="30" r="5" /><circle cx="110" cy="50" r="5" /><circle cx="70" cy="55" r="4" />
      </g>
    </svg>
  )
}

