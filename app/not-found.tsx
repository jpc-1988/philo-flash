import Link from 'next/link'
import { traduction } from '@/lib/langue-serveur'

export default async function NotFound() {
  const { t } = await traduction()
  return (
    <main className="mx-auto flex max-w-[37rem] flex-col items-start gap-5 px-6 py-12">
      <p className="enseigne">PhiloDilemme</p>
      <h1 className="titre text-3xl">{t('Cette page n’existe pas.', 'This page does not exist.')}</h1>
      <p>{t('L’adresse est peut-être incomplète, ou la page a été déplacée.', 'The address may be incomplete, or the page may have moved.')}</p>
      <Link href="/" className="bouton">{t('Retour à l’accueil', 'Back to the home page')}</Link>
    </main>
  )
}
