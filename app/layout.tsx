import type { Metadata } from 'next'
import { Newsreader } from 'next/font/google'
import './globals.css'

// Police servie depuis notre propre domaine (téléchargée à la compilation) : aucune requête du visiteur vers Google.
const newsreader = Newsreader({ subsets: ['latin'], style: ['normal', 'italic'], axes: ['opsz'], display: 'swap', variable: '--police' })

export const metadata: Metadata = {
  title: 'Philo Flash',
  description: 'Un dilemme philosophique par jour, discuté avec Socrate, pour préparer le bac de philo.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={newsreader.variable}>
      <body className="min-h-screen">{children}</body>
    </html>
  )
}
