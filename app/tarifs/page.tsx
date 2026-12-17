import Link from 'next/link'
import { GRATUITES, OFFRES, PAIEMENT_REEL } from '@/lib/offres'

export const metadata = { title: 'Formules — Philo Flash' }

export default function Tarifs() {
  return (
    <main className="mx-auto flex max-w-[37rem] flex-col gap-6 px-5 py-10">
      <Link href="/" className="lien note">← Retour</Link>
      <h1 className="titre text-4xl">Formules</h1>
      {!PAIEMENT_REEL && (
        <p className="marge-grise note">
          <b>Mode test.</b> Philo Flash n&apos;est pas encore commercialisé : le parcours d&apos;achat fonctionne de bout en bout, mais aucun paiement n&apos;est demandé ni encaissé.
        </p>
      )}
      <div className="bloc">
        <p className="titre text-2xl">Découverte <span className="note block">gratuit</span></p>
        <p className="mt-1">{GRATUITES} dilemmes complets, avec le plan et les fiches, pour voir si la méthode te convient.</p>
      </div>
      {OFFRES.map(o => (
        <div key={o.id} className="bloc">
          <p className="titre text-2xl">{o.nom} <span className="note block">{o.prix} {o.periode}</span></p>
          <p className="mt-1">{o.resume}</p>
          <ul className="mt-2 list-disc pl-5 text-sm">{o.details.map(x => <li key={x}>{x}</li>)}</ul>
          <Link href={`/paiement?offre=${o.id}`} className="lien lien-fort mt-4 block">Choisir {o.nom}</Link>
        </div>
      ))}
      <p className="text-sm" style={{ color: 'var(--gris)' }}>
        Prix TTC. Un dilemme par jour pour tout le monde : l&apos;entraînement régulier compte plus que la quantité. L&apos;abonnement mensuel se résilie en un clic depuis la page Compte et reste ouvert jusqu&apos;à la fin du mois payé. Voir les <Link href="/legal/cgv" className="underline">conditions générales de vente</Link>.
      </p>
    </main>
  )
}
