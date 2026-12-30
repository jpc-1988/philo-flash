import type { NextConfig } from 'next'

// Le navigateur n'exécute et ne contacte que ce qui vient du site et de Supabase : cela complique l'envoi ailleurs d'une session volée.
// 'unsafe-inline' : Next écrit ses données de page dans des balises script en ligne.
const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
const CSP = [
  "default-src 'self'", `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''}`, "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:", "font-src 'self'", `connect-src 'self' ${supabase}`, "form-action 'self'",
  "frame-ancestors 'none'", // le site ne peut pas être affiché dans une autre page (clic détourné)
  "base-uri 'self'", "object-src 'none'",
].join('; ')

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Page retirée (« Comment c'est construit ») : un ancien lien mène à l'accueil.
  redirects: async () => ['/coulisses', '/behind-the-scenes'].map(source => ({ source, destination: '/', permanent: true })),
  headers: async () => [{
    source: '/:path*',
    headers: [
      { key: 'Content-Security-Policy', value: CSP },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }, // les liens d'email portent un jeton dans l'adresse
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
    ],
  }],
}

export default nextConfig
