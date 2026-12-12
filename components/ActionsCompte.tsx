'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

const contour = 'titre rounded-lg border px-6 py-3 text-lg'
const style = { borderColor: 'rgba(107,30,46,.25)', color: '#6B1E2E' }

/** Résiliation en un clic de l'abonnement mensuel (mode test : fonction resilier_demo). */
export function BoutonResilier() {
  const router = useRouter()
  const [etape, setEtape] = useState<'repos' | 'confirmer' | 'erreur'>('repos')
  if (etape === 'repos') return <button onClick={() => setEtape('confirmer')} className={contour} style={style}>Résilier mon abonnement</button>
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm">{etape === 'erreur' ? 'La résiliation n’a pas pu être enregistrée. Réessaie.' : 'Ton accès reste ouvert jusqu’à la fin du mois payé, puis l’abonnement s’arrête. Confirmer ?'}</p>
      <div className="flex gap-2">
        <button onClick={async () => { const { error } = await createClient().rpc('resilier_demo'); if (error) setEtape('erreur'); else { setEtape('repos'); router.refresh() } }} className={contour} style={{ background: '#6B1E2E', color: '#F5F0E8' }}>Oui, résilier</button>
        <button onClick={() => setEtape('repos')} className={contour} style={style}>Annuler</button>
      </div>
    </div>
  )
}

/** Suppression d'un plan sauvegardé et de ses fiches. */
export function BoutonSupprimerPlan({ id }: { id: string }) {
  const router = useRouter()
  const [confirmer, setConfirmer] = useState(false)
  if (!confirmer) return <button onClick={() => setConfirmer(true)} className="self-start text-sm underline" style={{ color: '#8B5E3C' }}>Supprimer ce plan</button>
  return (
    <p className="text-sm">Supprimer ce plan et ses fiches ?{' '}
      <button onClick={async () => { await createClient().rpc('supprimer_seance', { p_id: id }); router.refresh() }} className="font-semibold underline" style={{ color: '#6B1E2E' }}>Oui, supprimer</button>{' · '}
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
  if (!ouvert) return <button onClick={() => setOuvert(true)} className="self-start text-sm underline" style={{ color: '#8B5E3C' }}>Supprimer mon compte et toutes mes données</button>
  return (
    <div className="flex flex-col gap-2 rounded-xl border p-4" style={{ borderColor: '#6B1E2E' }}>
      <p className="text-sm">Tes plans, tes fiches et ton compte seront effacés définitivement. Si tu as une formule en cours, elle sera perdue. Tape <b>SUPPRIMER</b> pour confirmer.</p>
      <input value={mot} onChange={e => setMot(e.target.value)} className="rounded-lg border bg-[#EDE6D6] px-3 py-2 outline-none" aria-label="Tape SUPPRIMER pour confirmer" />
      {error && <p className="text-sm" style={{ color: '#6B1E2E' }}>{error}</p>}
      <div className="flex gap-2">
        <button disabled={mot !== 'SUPPRIMER'} onClick={async () => {
          const supabase = createClient()
          const { error } = await supabase.rpc('supprimer_mon_compte')
          if (error) return setError('La suppression a échoué. Réessaie ou écris-nous.')
          await supabase.auth.signOut(); router.push('/'); router.refresh()
        }} className={contour} style={{ background: '#6B1E2E', color: '#F5F0E8', opacity: mot === 'SUPPRIMER' ? 1 : .5 }}>Supprimer définitivement</button>
        <button onClick={() => { setOuvert(false); setMot('') }} className={contour} style={style}>Annuler</button>
      </div>
    </div>
  )
}
