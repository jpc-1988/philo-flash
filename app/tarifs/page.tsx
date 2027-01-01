import Link from 'next/link'
import { traduction } from '@/lib/langue-serveur'
import { euros, GRATUITES, NB_DILEMMES, offres, PAIEMENT_REEL, textesOffre } from '@/lib/offres'

export const dynamic = 'force-dynamic' // le prix dépend de la date : jamais de page figée à la construction

export const generateMetadata = async () => {
  const { l, t } = await traduction()
  return {
    title: `${t('Formules et prix', 'Plans and prices')} — PhiloDilemme`,
    description: l === 'en'
      ? `${GRATUITES} free dilemmas to try the method, then one dilemma a day to practise the philosophy essay: monthly subscription or pack until the exam.`
      : `${GRATUITES} dilemmes gratuits pour essayer la méthode, puis un dilemme par jour pour s’entraîner à la dissertation de philo : abonnement mensuel ou pack jusqu’au bac.`,
  }
}

export default async function Tarifs() {
  const { l, t } = await traduction()
  return (
    <main className="mx-auto flex max-w-[37rem] flex-col gap-6 px-5 py-10">
      <Link href="/" className="lien note">← {t('Retour', 'Back')}</Link>
      <h1 className="titre text-4xl">{t('Formules', 'Plans')}</h1>
      {!PAIEMENT_REEL && (
        <p className="marge-grise note">
          <b>{t('Mode test.', 'Test mode.')}</b> {t('PhiloDilemme n’est pas encore commercialisé : le parcours d’achat fonctionne de bout en bout avec une carte de test, sans qu’aucune vraie carte ne soit débitée.', 'PhiloDilemme is not on sale yet: the purchase flow works end to end with a test card, and no real card is charged.')}
        </p>
      )}
      <div className="bloc">
        <p className="titre text-2xl">{t('Découverte', 'Discovery')} <span className="note block">{t('gratuit', 'free')}</span></p>
        <p className="mt-1">{l === 'en' ? `${GRATUITES} complete dilemmas, with the outline and the author notes, to see whether the method suits you.` : `${GRATUITES} dilemmes complets, avec le plan et les fiches, pour voir si la méthode te convient.`}</p>
      </div>
      {offres().map(o => {
        const x = textesOffre(o, l)
        return (
          <div key={o.id} className="bloc">
            <p className="titre text-2xl">{x.nom} <span className="note block">{euros(o.centimes, l)} {x.periode}</span></p>
            <p className="mt-1">{x.resume}</p>
            <ul className="mt-2 list-disc pl-5 text-sm">{x.details.map(d => <li key={d}>{d}</li>)}</ul>
            <Link href={`/paiement?offre=${o.id}`} className="bouton mt-5">{t('Choisir', 'Choose')} {x.nom}</Link>
          </div>
        )
      })}
      <p className="text-sm" style={{ color: 'var(--gris)' }}>
        {l === 'en' ? `PhiloDilemme has ${NB_DILEMMES} different dilemmas, each offered once. ` : `PhiloDilemme compte ${NB_DILEMMES} dilemmes différents, chacun proposé une seule fois. `}
        {t('Prix TTC. Un dilemme par jour pour tout le monde : l’entraînement régulier compte plus que la quantité. L’abonnement mensuel se résilie en un clic depuis la page Compte et reste ouvert jusqu’à la fin du mois payé. Voir les', 'Prices include tax. One dilemma a day for everyone: regular practice matters more than quantity. The monthly subscription is cancelled in one click from the Account page and stays open until the end of the paid month. See the')}{' '}
        <Link href="/legal/cgv" className="underline">{t('conditions générales de vente', 'terms of sale (in French)')}</Link>.
      </p>
    </main>
  )
}
