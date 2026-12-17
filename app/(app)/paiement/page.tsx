'use client'
import Link from 'next/link'
import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { PAIEMENT_REEL, trouverOffre } from '@/lib/offres'

// Récapitulatif de commande. En mode test, la validation active l'accès sans aucun paiement (activer_acces_demo).
function Paiement() {
  const router = useRouter()
  const offre = trouverOffre(useSearchParams().get('offre'))
  const [majeur, setMajeur] = useState(false)
  const [immediat, setImmediat] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (!offre) return <p>Formule inconnue. <Link href="/tarifs" className="underline">Voir les formules</Link></p>

  async function valider() {
    if (PAIEMENT_REEL) return setError('Le paiement réel n’est pas encore branché.')
    setBusy(true); setError('')
    const { error } = await createClient().rpc('activer_acces_demo', { p_plan: offre!.id })
    if (error) { setError('La commande n’a pas pu être enregistrée. Réessaie.'); setBusy(false); return }
    router.push('/compte?commande=ok'); router.refresh()
  }

  return (
    <div className="flex flex-col gap-5">
      <h1 className="titre text-3xl">Ta commande</h1>
      {!PAIEMENT_REEL && <p className="marge-grise note"><b>Mode test.</b> Aucune carte n&apos;est demandée et rien n&apos;est débité. En validant, la formule s&apos;active sur ton compte comme après un vrai paiement.</p>}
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
      <button onClick={valider} disabled={!majeur || !immediat || busy} className="lien lien-fort" style={{ opacity: !majeur || !immediat || busy ? .5 : 1 }}>
        {PAIEMENT_REEL ? 'Commander avec obligation de paiement' : 'Valider la commande (test, sans paiement)'}
      </button>
      <Link href="/tarifs" className="text-center lien note">Changer de formule</Link>
    </div>
  )
}

export default function PaiementPage() { return <Suspense><Paiement /></Suspense> }
