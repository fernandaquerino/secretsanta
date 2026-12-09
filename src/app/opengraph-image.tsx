import { ImageResponse } from 'next/og'

export const alt = 'QUERINOEL — O Natal Oficial da Família Querino'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

/** Imagem de prévia genérica: sem nomes, fotos ou tokens. */
export default function OpengraphImage() {
  const bulbs = ['#B52C36', '#E8BF67', '#438A57', '#5DA9E9', '#F28C9B']
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#183D2C',
          color: '#FFF0D5',
          position: 'relative',
          border: '18px solid #2A1A14',
        }}
      >
        <div style={{ position: 'absolute', top: 30, left: 0, right: 0, display: 'flex', justifyContent: 'space-around' }}>
          {Array.from({ length: 14 }).map((_, i) => (
            <div key={i} style={{ width: 34, height: 52, borderRadius: 30, background: bulbs[i % bulbs.length], border: '5px solid #2A1A14' }} />
          ))}
        </div>
        <div style={{ fontSize: 150, fontWeight: 900, letterSpacing: 4, display: 'flex', color: '#FFF0D5', textShadow: '8px 8px 0 #B52C36' }}>
          QUERINOEL
        </div>
        <div style={{ fontSize: 46, marginTop: 18, color: '#E8BF67', display: 'flex' }}>Muita comida, pouco juízo e nenhum silêncio.</div>
        <div style={{ fontSize: 32, marginTop: 26, display: 'flex', background: '#B52C36', padding: '10px 30px', borderRadius: 40, border: '5px solid #2A1A14' }}>
          🎅 O Natal Oficial da Família Querino 🍗
        </div>
      </div>
    ),
    size,
  )
}
