import type { Metadata, Viewport } from 'next'
import { dancing, fredoka, lilita, nunito } from './fonts'
import './globals.css'

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? 'http://localhost:3000'),
  title: {
    default: 'QUERINOEL 2026 — O Natal Oficial da Família Querino',
    template: '%s · QUERINOEL',
  },
  description: 'Muita comida, pouco juízo e nenhum silêncio.',
  applicationName: 'QUERINOEL',
  referrer: 'no-referrer',
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false, noimageindex: true } },
  openGraph: {
    type: 'website',
    siteName: 'QUERINOEL',
    title: 'QUERINOEL 2026 — O Natal Oficial da Família Querino',
    description: 'Muita comida, pouco juízo e nenhum silêncio. 🎅🍗',
    locale: 'pt_BR',
  },
  twitter: { card: 'summary_large_image' },
  formatDetection: { telephone: false },
}

export const viewport: Viewport = {
  themeColor: '#B52C36',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${lilita.variable} ${fredoka.variable} ${nunito.variable} ${dancing.variable}`}>
      <body className="antialiased">{children}</body>
    </html>
  )
}
