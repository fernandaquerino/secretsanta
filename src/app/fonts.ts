import { Dancing_Script, Fredoka, Lilita_One, Nunito } from 'next/font/google'

/** Títulos expressivos */
export const lilita = Lilita_One({ weight: '400', subsets: ['latin'], variable: '--font-lilita', display: 'swap' })
/** Botões e destaques arredondados */
export const fredoka = Fredoka({ subsets: ['latin'], variable: '--font-fredoka', display: 'swap', weight: ['500', '600', '700'] })
/** Texto corrido, alta legibilidade */
export const nunito = Nunito({ subsets: ['latin'], variable: '--font-nunito', display: 'swap' })
/** Nomes "bordados no avental" e placas — como nas caricaturas e na capa */
export const dancing = Dancing_Script({ subsets: ['latin'], variable: '--font-dancing', display: 'swap', weight: ['600', '700'] })
