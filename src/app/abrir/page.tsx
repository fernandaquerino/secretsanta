import type { Metadata } from 'next'
import { TokenExchange } from './TokenExchange'

export const metadata: Metadata = {
  title: 'Seu convite chegou!',
  description: 'Muita comida, pouco juízo e nenhum silêncio. 🎅🍗',
  robots: { index: false, follow: false },
}

/** Página estática: lê o token do fragmento (#) e troca por um cookie httpOnly. */
export default function OpenInvitePage() {
  return <TokenExchange />
}
