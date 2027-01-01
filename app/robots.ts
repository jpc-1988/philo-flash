import type { MetadataRoute } from 'next'
import { ADRESSE_SITE } from '@/lib/adresse'

// /robots.txt : ce que les moteurs de recherche peuvent lire. Les pages d'élève demandent une connexion, elles n'ont pas à être listées ici.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/', disallow: '/api/' }, sitemap: `${ADRESSE_SITE}/sitemap.xml` }
}
