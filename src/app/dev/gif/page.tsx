import { notFound } from 'next/navigation'
import { GifLab } from './GifLab'

export const metadata = { title: 'Laboratório de GIF (dev)' }

/** Ferramenta de desenvolvimento: escolha uma imagem local e gere o GIF. */
export default function DevGif() {
  if (process.env.NODE_ENV === 'production') notFound()
  return <GifLab />
}
