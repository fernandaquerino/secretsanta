import type { NextConfig } from 'next'

const securityHeaders = [
  { key: 'Referrer-Policy', value: 'no-referrer' },
  { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive, nosnippet, noimageindex' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
]

const privateNoStore = [{ key: 'Cache-Control', value: 'private, no-store, max-age=0, must-revalidate' }]

const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: { root: process.cwd() },
  reactStrictMode: true,
  serverExternalPackages: ['sharp'],
  experimental: {
    serverActions: {
      // fotos são comprimidas no navegador antes do envio; Vercel limita a 4.5 MB
      bodySizeLimit: '4mb',
    },
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      { source: '/p/:path*', headers: privateNoStore },
      { source: '/abrir', headers: privateNoStore },
      { source: '/eu/:path*', headers: privateNoStore },
      { source: '/eu', headers: privateNoStore },
      { source: '/admin/:path*', headers: privateNoStore },
      { source: '/admin', headers: privateNoStore },
      { source: '/api/:path*', headers: privateNoStore },
    ]
  },
}

export default nextConfig
