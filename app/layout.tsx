import type { Metadata } from 'next'
import { Newsreader } from 'next/font/google'
import { LangueProvider, LienLangue } from '@/components/Langue'
import { ADRESSE_SITE } from '@/lib/adresse'
import { langue } from '@/lib/langue-serveur'
import './globals.css'

// Police servie depuis notre propre domaine (téléchargée à la compilation) : aucune requête du visiteur vers Google.
const newsreader = Newsreader({ subsets: ['latin'], style: ['normal', 'italic'], axes: ['opsz'], display: 'swap', variable: '--police' })

export async function generateMetadata(): Promise<Metadata> {
  return {
    // L'ancienne adresse (philo-flash.vercel.app) répond toujours : chaque page désigne la nouvelle comme la bonne, pour les moteurs de recherche.
    metadataBase: new URL(ADRESSE_SITE),
    alternates: { canonical: './' },
    title: 'PhiloDilemme',
    description: (await langue()) === 'en'
      ? 'One philosophical dilemma a day, discussed with Socrate, to prepare the French baccalauréat philosophy essay.'
      : 'Un dilemme philosophique par jour, discuté avec Socrate, pour préparer le bac de philo.',
  }
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const l = await langue()
  return (
    <html lang={l} className={newsreader.variable}>
      <body className="min-h-screen">
        <LangueProvider langue={l}><LienLangue />{children}</LangueProvider>
      </body>
    </html>
  )
}
