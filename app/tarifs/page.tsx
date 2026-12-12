import Link from 'next/link'
import { GRATUITES, OFFRES, PAIEMENT_REEL } from '@/lib/offres'

export const metadata = { title: 'Formules — Philo Flash' }

export default function Tarifs() {
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-6 px-5 py-10">
      <Link href="/" className="text-sm underline" style={{ color: '#8B5E3C' }}>← Retour</Link>
      <h1 className="titre text-4xl font-semibold" style={{ color: '#6B1E2E' }}>Formules</h1>
      {!PAIEMENT_REEL && (
        <p className="rounded-xl border p-4 text-sm" style={{ borderColor: '#8B5E3C' }}>
          <b>Mode test.</b> Philo Flash n&apos;est pas encore commercialisé : le parcours d&apos;achat fonctionne de bout en bout, mais aucun paiement n&apos;est demandé ni encaissé.
        </p>
      )}
      <div className="rounded-xl p-5" style={{ background: '#EDE6D6' }}>
        <p className="titre text-2xl font-semibold">Découverte <span className="text-lg font-medium">· gratuit</span></p>
        <p className="mt-1">{GRATUITES} dilemmes complets, avec le plan et les fiches, pour voir si la méthode te convient.</p>
      </div>
      {OFFRES.map(o => (
        <div key={o.id} className="rounded-xl p-5" style={{ background: o.id === 'pack' ? '#DCCBB0' : '#E6D9C3' }}>
          <p className="titre text-2xl font-semibold">{o.nom} <span className="text-lg font-medium">· {o.prix} {o.periode}</span></p>
          <p className="mt-1">{o.resume}</p>
          <ul className="mt-2 list-disc pl-5 text-sm">{o.details.map(x => <li key={x}>{x}</li>)}</ul>
          <Link href={`/paiement?offre=${o.id}`} className="titre mt-4 block rounded-full px-7 py-3 text-center text-lg" style={{ background: '#6B1E2E', color: '#F5F0E8' }}>Choisir {o.nom}</Link>
        </div>
      ))}
      <p className="text-sm" style={{ color: '#8B5E3C' }}>
        Prix TTC. Un dilemme par jour pour tout le monde : l&apos;entraînement régulier compte plus que la quantité. L&apos;abonnement mensuel se résilie en un clic depuis la page Compte et reste ouvert jusqu&apos;à la fin du mois payé. Voir les <Link href="/legal/cgv" className="underline">conditions générales de vente</Link>.
      </p>
    </main>
  )
}
