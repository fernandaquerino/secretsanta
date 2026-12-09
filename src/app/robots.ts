import type { MetadataRoute } from 'next'

/** Nada aqui deve ser indexado. Segredo de família! */
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: '*', disallow: '/' }] }
}
