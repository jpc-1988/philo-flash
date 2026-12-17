'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

const contour = 'lien'

// Résilie l'abonnement : par Stripe s'il existe, sinon par le parcours simulé (fonction resilier_demo).
async function resilier(immediat = false): Promise<boolean> {
  const r = await fetch('/api/paiement/resilier', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ immediat }) }).catch(() => null)
  if (!r?.ok) return false
  const rep = await r.json()
  if (!rep.simule) return true
  if (immediat) return true // rien à arrêter chez le prestataire
  return !(await createClient().rpc('resilier_demo')).error
}

/** Résiliation en ligne de l'abonnement mensuel. */
export function BoutonResilier() {
  const router = useRouter()
  const [etape, setEtape] = useState<'repos' | 'confirmer' | 'erreur'>('repos')
  if (etape === 'repos') return <button onClick={() => setEtape('confirmer')} className={contour}>Résilier mon abonnement</button>
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm">{etape === 'erreur' ? 'La résiliation n’a pas pu être enregistrée. Réessaie.' : 'Ton accès reste ouvert jusqu’à la fin du mois payé, puis l’abonnement s’arrête. Confirmer ?'}</p>
      <div className="flex gap-6">
        <button onClick={async () => { if (await resilier()) { setEtape('repos'); router.refresh() } else setEtape('erreur') }} className="bouton bouton-petit">Oui, résilier</button>
        <button onClick={() => setEtape('repos')} className={contour}>Annuler</button>
      </div>
    </div>
  )
}

/** Suppression d'un plan sauvegardé et de ses fiches. */
export function BoutonSupprimerPlan({ id }: { id: string }) {
  const router = useRouter()
  const [confirmer, setConfirmer] = useState(false)
  if (!confirmer) return <button onClick={() => setConfirmer(true)} className="self-start lien note">Supprimer ce plan</button>
  return (
    <p className="text-sm">Supprimer ce plan et ses fiches ?{' '}
      <button onClick={async () => { await createClient().rpc('supprimer_seance', { p_id: id }); router.refresh() }} className="lien">Oui, supprimer</button>{' · '}
      <button onClick={() => setConfirmer(false)} className="underline">Annuler</button>
    </p>
  )
}

/** Suppression du compte et de toutes les données : il faut taper SUPPRIMER pour confirmer. */
export function SupprimerCompte() {
  const router = useRouter()
  const [ouvert, setOuvert] = useState(false)
  const [mot, setMot] = useState('')
  const [error, setError] = useState('')
  if (!ouvert) return <button onClick={() => setOuvert(true)} className="self-start lien note">Supprimer mon compte et toutes mes données</button>
  return (
    <div className="marge flex flex-col gap-2">
      <p className="text-sm">Tes plans, tes fiches et ton compte seront effacés définitivement. Si tu as une formule en cours, elle sera perdue. Tape <b>SUPPRIMER</b> pour confirmer.</p>
      <input value={mot} onChange={e => setMot(e.target.value)} className="champ" aria-label="Tape SUPPRIMER pour confirmer" />
      {error && <p className="text-sm" style={{ color: 'var(--vert)' }}>{error}</p>}
      <div className="flex gap-6">
        <button disabled={mot !== 'SUPPRIMER'} onClick={async () => {
          const supabase = createClient()
          // D'abord arrêter un éventuel abonnement payant, sinon il continuerait d'être prélevé sans compte.
          if (!(await resilier(true))) return setError('Ton abonnement n’a pas pu être arrêté, donc rien n’a été supprimé. Réessaie ou écris-nous.')
          const { error } = await supabase.rpc('supprimer_mon_compte')
          if (error) return setError('La suppression a échoué. Réessaie ou écris-nous.')
          await supabase.auth.signOut(); router.push('/'); router.refresh()
        }} className="bouton bouton-petit">Supprimer définitivement</button>
        <button onClick={() => { setOuvert(false); setMot('') }} className={contour}>Annuler</button>
      </div>
    </div>
  )
}
