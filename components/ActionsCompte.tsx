'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useT } from '@/components/Langue'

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
export function BoutonResilier({ immediat = false }: { immediat?: boolean }) {
  const router = useRouter()
  const [etape, setEtape] = useState<'repos' | 'confirmer' | 'erreur'>('repos')
  const t = useT()
  if (etape === 'repos') return <button onClick={() => setEtape('confirmer')} className={contour}>{immediat ? t('Arrêter cet abonnement', 'Stop this subscription') : t('Résilier mon abonnement', 'Cancel my subscription')}</button>
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm">{etape === 'erreur' ? t('La résiliation n’a pas pu être enregistrée. Réessaie.', 'The cancellation could not be recorded. Try again.') : immediat ? t('L’abonnement s’arrête tout de suite et plus aucun prélèvement ne sera tenté. Confirmer ?', 'The subscription stops now and no further payment will be attempted. Confirm?') : t('Ton accès reste ouvert jusqu’à la fin du mois payé, puis l’abonnement s’arrête. Confirmer ?', 'Your access stays open until the end of the paid month, then the subscription stops. Confirm?')}</p>
      <div className="flex gap-6">
        <button onClick={async () => { if (await resilier(immediat)) { setEtape('repos'); router.refresh() } else setEtape('erreur') }} className="bouton bouton-petit">{t('Oui, résilier', 'Yes, cancel it')}</button>
        <button onClick={() => setEtape('repos')} className={contour}>{t('Annuler', 'Keep it')}</button>
      </div>
    </div>
  )
}

/** Reprise d'un abonnement mensuel résilié dont le mois payé n'est pas terminé. */
export function BoutonReprendre() {
  const router = useRouter()
  const [etat, setEtat] = useState<'repos' | 'envoi' | 'erreur'>('repos')
  const t = useT()
  async function reprendre() {
    setEtat('envoi')
    const r = await fetch('/api/paiement/reprendre', { method: 'POST' }).catch(() => null)
    if (!r?.ok) return setEtat('erreur')
    if ((await r.json()).simule) return router.push('/paiement?offre=mensuel')
    setEtat('repos'); router.refresh()
  }
  return (
    <div className="flex flex-col items-start gap-2">
      <button onClick={reprendre} disabled={etat === 'envoi'} className="bouton bouton-petit">{t('Reprendre mon abonnement', 'Resume my subscription')}</button>
      <p className="note">{etat === 'erreur' ? t('La reprise n’a pas pu être enregistrée. Réessaie.', 'The subscription could not be resumed. Try again.') : t('Aucun paiement maintenant : le renouvellement mensuel reprend à l’échéance.', 'No payment now: monthly renewal starts again at the end of the paid month.')}</p>
    </div>
  )
}

/** Suppression d'un plan sauvegardé et de ses fiches. */
export function BoutonSupprimerPlan({ id }: { id: string }) {
  const router = useRouter()
  const [confirmer, setConfirmer] = useState(false)
  const [echec, setEchec] = useState(false)
  const t = useT()
  if (!confirmer) return <button onClick={() => setConfirmer(true)} className="self-start lien note">{t('Supprimer ce plan', 'Delete this outline')}</button>
  return (
    <p className="text-sm">{echec ? t('Le plan n’a pas pu être supprimé. Réessayer ?', 'The outline could not be deleted. Try again?') : t('Supprimer ce plan et ses fiches ?', 'Delete this outline and its author notes?')}{' '}
      <button onClick={async () => { const { error } = await createClient().rpc('supprimer_seance', { p_id: id }); setEchec(!!error); if (!error) router.refresh() }} className="lien">{t('Oui, supprimer', 'Yes, delete')}</button>{' · '}
      <button onClick={() => setConfirmer(false)} className="underline">{t('Annuler', 'Cancel')}</button>
    </p>
  )
}

/** Suppression du compte et de toutes les données : il faut taper SUPPRIMER pour confirmer. */
export function SupprimerCompte() {
  const router = useRouter()
  const [ouvert, setOuvert] = useState(false)
  const [mot, setMot] = useState('')
  const [error, setError] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const t = useT()
  const MOT = t('SUPPRIMER', 'DELETE')
  if (!ouvert) return <button onClick={() => setOuvert(true)} className="self-start lien note">{t('Supprimer mon compte', 'Delete my account')}</button>
  return (
    <div className="marge flex flex-col gap-2">
      <p className="text-sm">{t('Tes plans, tes fiches et ton compte seront effacés définitivement. Si tu as une formule en cours, elle sera perdue. Une empreinte de ton adresse email est gardée ici 12 mois après ton dernier dilemme gratuit, pour que l’offre gratuite ne serve qu’une fois. Si tu as passé une commande, Stripe garde aussi la trace du paiement, et la référence d’un paiement à problème est notée ici 12 mois. Pour confirmer, tape', 'Your outlines, your author notes and your account will be erased for good. If you have a plan running, it will be lost. A code calculated from your email address is kept on this site for 12 months after your last free dilemma, so that the free offer is used once. If you placed an order, Stripe also keeps the payment record, and the reference of a payment that went wrong is noted here for 12 months. To confirm, type')} <b>{MOT}</b>.</p>
      <input value={mot} onChange={e => setMot(e.target.value)} className="champ" aria-label={t('Tape SUPPRIMER pour confirmer', 'Type DELETE to confirm')} />
      {error && <p role="alert" className="text-sm" style={{ color: 'var(--vert)' }}>{error}</p>}
      <div className="flex gap-6">
        <button disabled={mot !== MOT || envoi} onClick={async () => {
          setError(''); setEnvoi(true)
          const echec = (m: string) => { setError(m); setEnvoi(false) }
          const supabase = createClient()
          // D'abord arrêter un éventuel abonnement payant, sinon il continuerait d'être prélevé sans compte.
          if (!(await resilier(true))) return echec(t('Ton abonnement n’a pas pu être arrêté, donc rien n’a été supprimé. Réessaie ou écris-nous.', 'Your subscription could not be stopped, so nothing was deleted. Try again or write to us.'))
          const { error } = await supabase.rpc('supprimer_mon_compte')
          if (error) return echec(t('La suppression a échoué. Réessaie ou écris-nous.', 'The deletion failed. Try again or write to us.'))
          await supabase.auth.signOut(); router.push('/'); router.refresh()
        }} className="bouton bouton-petit">{t('Supprimer définitivement', 'Delete for good')}</button>
        <button onClick={() => { setOuvert(false); setMot('') }} className={contour}>{t('Annuler', 'Cancel')}</button>
      </div>
    </div>
  )
}
