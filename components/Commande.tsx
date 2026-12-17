'use client'
import Link from 'next/link'
import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { PAIEMENT_REEL, trouverOffre } from '@/lib/offres'

// Récapitulatif de commande. Selon le serveur : parcours simulé (aucun prestataire branché, activer_acces_demo)
// ou page de paiement Stripe (bac à sable tant que PAIEMENT_REEL vaut false).
function Paiement({ stripe }: { stripe: boolean }) {
  const router = useRouter()
  const offre = trouverOffre(useSearchParams().get('offre'))
  const [majeur, setMajeur] = useState(false)
  const [immediat, setImmediat] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (!offre) return <p>Formule inconnue. <Link href="/tarifs" className="underline">Voir les formules</Link></p>

  async function valider() {
    setBusy(true); setError('')
    const echec = (m: string) => { setError(m); setBusy(false) }
    const r = await fetch('/api/paiement/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ offre: offre!.id }) }).catch(() => null)
    if (!r) return echec('Connexion impossible. Réessaie.')
    if (r.status === 409) return echec('Tu as déjà une formule en cours : regarde ta page Compte.')
    if (!r.ok) return echec('La page de paiement n’a pas pu être ouverte. Réessaie.')
    const rep = await r.json()
    if (rep.url) { window.location.href = rep.url; return }
    if (PAIEMENT_REEL) return echec('Le paiement n’est pas disponible pour le moment.')
    const { error } = await createClient().rpc('activer_acces_demo', { p_plan: offre!.id })
    if (error) return echec('La commande n’a pas pu être enregistrée. Réessaie.')
    router.push('/compte?commande=ok'); router.refresh()
  }

  return (
    <div className="flex flex-col gap-5">
      <h1 className="titre text-3xl">Ta commande</h1>
      {!PAIEMENT_REEL && (stripe
        ? <p className="marge-grise note"><b>Mode test.</b> Le paiement passe par Stripe dans son environnement d&apos;essai : aucune vraie carte n&apos;est débitée. Utilise la carte de test 4242 4242 4242 4242, avec une date future et un code quelconque.</p>
        : <p className="marge-grise note"><b>Mode test.</b> Aucune carte n&apos;est demandée et rien n&apos;est débité. En validant, la formule s&apos;active sur ton compte comme après un vrai paiement.</p>)}
      <div className="bloc">
        <p className="titre text-2xl">{offre.nom}</p>
        <p>{offre.resume}</p>
        <p className="titre mt-3 text-xl">Total : {offre.prix} TTC {offre.periode}</p>
        {offre.id === 'mensuel' && <p className="mt-1 text-sm">Renouvelé chaque mois jusqu&apos;à résiliation. Résiliation en un clic depuis la page Compte.</p>}
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={majeur} onChange={e => setMajeur(e.target.checked)} className="mt-1" />
        <span>Je suis majeur, ou c&apos;est mon parent ou responsable légal qui passe cette commande avec moi. J&apos;accepte les <Link href="/legal/cgv" className="underline" target="_blank">conditions générales de vente</Link>.</span>
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={immediat} onChange={e => setImmediat(e.target.checked)} className="mt-1" />
        <span>Je demande à accéder au service tout de suite, sans attendre la fin du délai de rétractation de 14 jours, et je reconnais qu&apos;en cas de rétractation je devrai payer la part du service déjà fournie.</span>
      </label>
      {error && <p className="text-sm" style={{ color: 'var(--vert)' }}>{error}</p>}
      <button onClick={valider} disabled={!majeur || !immediat || busy} className="bouton" style={{ opacity: !majeur || !immediat || busy ? .5 : 1 }}>
        {PAIEMENT_REEL ? 'Commander avec obligation de paiement' : stripe ? 'Payer avec la carte de test' : 'Valider la commande (test, sans paiement)'}
      </button>
      <Link href="/tarifs" className="text-center lien note">Changer de formule</Link>
    </div>
  )
}

export function Commande({ stripe }: { stripe: boolean }) { return <Suspense><Paiement stripe={stripe} /></Suspense> }
