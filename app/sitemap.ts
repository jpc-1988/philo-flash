import type { MetadataRoute } from 'next'
import { ADRESSE_SITE } from '@/lib/adresse'

// /sitemap.xml : les pages publiques à proposer aux moteurs de recherche. Une nouvelle page publique s'ajoute ici.
export default function sitemap(): MetadataRoute.Sitemap {
  return ['/', '/tarifs', '/legal', '/legal/cgv'].map(p => ({ url: ADRESSE_SITE + p }))
}
