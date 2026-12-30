'use client'
import { useEffect } from 'react'
import { useT } from '@/components/Langue'

// Panne pendant l'affichage d'une page (base de données injoignable, par exemple).
export default function Erreur({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useT()
  useEffect(() => { console.error('[PhiloDilemme]', error) }, [error])
  return (
    <main className="mx-auto flex max-w-[37rem] flex-col items-start gap-5 px-6 py-12">
      <p className="enseigne">PhiloDilemme</p>
      <h1 className="titre text-3xl">{t('La page n’a pas pu s’ouvrir.', 'The page could not be opened.')}</h1>
      <p>{t('Rien n’est perdu : tes plans et ta séance en cours sont enregistrés. Réessaie dans un instant.', 'Nothing is lost: your outlines and your current session are saved. Try again in a moment.')}</p>
      <button onClick={reset} className="bouton">{t('Réessayer', 'Try again')}</button>
    </main>
  )
}
