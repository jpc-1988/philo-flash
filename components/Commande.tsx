'use client'
import Link from 'next/link'
import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { PAIEMENT_REEL, euros, finPack, textesOffre, trouverOffre, type IdOffre } from '@/lib/offres'
import { useLangue, useT } from '@/components/Langue'

// Récapitulatif de commande, puis page de paiement Stripe (bac à sable tant que PAIEMENT_REEL vaut false). Sans clé Stripe, les commandes sont fermées.
type Prix = Record<IdOffre, number>
const FORMAT = { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' } as const
function Paiement({ stripe, mensuel, actif, prix }: { stripe: boolean; mensuel: boolean; actif: boolean; prix: Prix }) {
  const router = useRouter()
  const offre = trouverOffre(useSearchParams().get('offre'))
  const [majeur, setMajeur] = useState(false)
  const [immediat, setImmediat] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const t = useT(), l = useLangue()
  if (!offre) return <p>{t('Formule inconnue.', 'Unknown plan.')} <Link href="/tarifs" className="underline">{t('Voir les formules', 'See the plans')}</Link></p>
  // Même règle que le serveur (api/paiement/session) : le seul changement permis avec une formule en cours est du mensuel au pack.
  if (actif && !(mensuel && offre.id === 'pack')) return (
    <div className="flex flex-col items-start gap-5">
      <h1 className="titre text-3xl">{t('Ta commande', 'Your order')}</h1>
      <p>{t('Tu as déjà une formule en cours : tu n’as rien à commander.', 'You already have a plan running: there is nothing to order.')}</p>
      <Link href="/compte" className="bouton">{t('Voir ma formule', 'See my plan')}</Link>
    </div>
  )
  const x = textesOffre(offre, l)
  // Dit avant de payer : en juin ou en juillet, il ne reste que quelques jours d'accès.
  const jusquA = new Date(finPack()), jours = Math.ceil((jusquA.getTime() - Date.now()) / 86_400_000)

  const pret = stripe && majeur && immediat && !busy

  async function valider() {
    setBusy(true); setError('')
    const echec = (m: string) => { setError(m); setBusy(false) }
    const r = await fetch('/api/paiement/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ offre: offre!.id, centimes: prix[offre!.id] }) }).catch(() => null)
    if (!r) return echec(t('Connexion impossible. Réessaie.', 'Connection failed. Try again.'))
    const motif = r.ok ? '' : await r.text()
    if (motif === 'en_attente') return echec(t('Ton paiement précédent est en train d’être enregistré. Rien n’a été débité de nouveau : regarde ta page Compte dans une minute, et écris-nous si rien ne change.', 'Your previous payment is being recorded. Nothing more was charged: check your Account page in a minute, and write to us if nothing changes.'))
    if (motif === 'ferme') return echec(t('Les commandes sont fermées pour le moment. Rien n’a été débité.', 'Orders are closed for now. Nothing was charged.'))
    if (motif === 'prix') { router.refresh(); return echec(t('Le prix de cette formule vient de changer. Le nouveau prix est affiché ci-dessus : vérifie-le, puis valide à nouveau.', 'The price of this plan has just changed. The new price is shown above: check it, then confirm again.')) }
    if (r.status === 409) return echec(t('Tu as déjà une formule en cours : regarde ta page Compte.', 'You already have a plan running: see your Account page.'))
    if (r.status === 403) return echec(t('Un compte de démonstration ne peut pas commander. Crée un compte avec ton adresse email.', 'A demonstration account cannot place an order. Create an account with your email address.'))
    if (r.status === 503) return echec(t('PhiloDilemme a atteint son plafond d’utilisation : la commande est fermée pour le moment. Rien n’a été débité.', 'PhiloDilemme has reached its usage cap: orders are closed for now. Nothing was charged.'))
    if (!r.ok) return echec(t('La page de paiement n’a pas pu être ouverte. Réessaie.', 'The payment page could not be opened. Try again.'))
    window.location.href = (await r.json()).url
  }

  return (
    <div className="flex flex-col gap-5">
      <h1 className="titre text-3xl">{t('Ta commande', 'Your order')}</h1>
      {!stripe ? <p className="marge-grise note">{t('Les commandes sont fermées pour le moment.', 'Orders are closed for now.')}</p>
        : !PAIEMENT_REEL && <p className="marge-grise note"><b>{t('Mode test.', 'Test mode.')}</b> {t('Le paiement passe par Stripe dans son environnement d’essai : aucune vraie carte n’est débitée. Utilise la carte de test 4242 4242 4242 4242, avec une date future et un code quelconque.', 'Payment goes through Stripe’s test environment: no real card is charged. Use the test card 4242 4242 4242 4242, with any future date and any code.')}</p>}
      <div className="bloc">
        <p className="titre text-2xl">{x.nom}</p>
        <p>{x.resume}</p>
        <p className="titre mt-3 text-xl">{t('Total :', 'Total:')} {euros(prix[offre.id], l)} {t('TTC', 'incl. tax')} {x.periode}</p>
        {offre.id === 'pack' && <p className="mt-1 text-sm">{l === 'en' ? `Access until ${jusquA.toLocaleDateString('en-GB', FORMAT)}, that is ${jours} day${jours > 1 ? 's' : ''} from today.` : `Accès jusqu’au ${jusquA.toLocaleDateString('fr-FR', FORMAT)} inclus, soit ${jours} jour${jours > 1 ? 's' : ''} à partir d’aujourd’hui.`}</p>}
        {offre.id === 'pack' && mensuel && <p className="mt-1 text-sm">{t('Ton abonnement mensuel s’arrête dès ce paiement : plus aucun prélèvement mensuel. Le mois en cours, déjà payé, n’est pas remboursé.', 'Your monthly subscription stops as soon as this payment is made: no further monthly charge. The current month, already paid, is not refunded.')}</p>}
        {offre.id === 'mensuel' && <p className="mt-1 text-sm">{t('Renouvelé chaque mois jusqu’à résiliation. Résiliation en un clic depuis la page Compte.', 'Renewed every month until cancelled. Cancel in one click from the Account page.')}</p>}
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={majeur} onChange={e => setMajeur(e.target.checked)} className="mt-1" />
        <span>{t('Je suis majeur, ou c’est mon parent ou responsable légal qui passe cette commande avec moi. J’accepte les', 'I am an adult, or my parent or legal guardian is placing this order with me. I accept the')} <Link href="/legal/cgv" className="underline" target="_blank">{t('conditions générales de vente', 'terms of sale (in French)')}</Link>.</span>
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={immediat} onChange={e => setImmediat(e.target.checked)} className="mt-1" />
        <span>{t('Je demande à accéder au service tout de suite, sans attendre la fin du délai de rétractation de 14 jours, et je reconnais qu’en cas de rétractation je devrai payer la part du service déjà fournie.', 'I ask to access the service immediately, without waiting for the end of the 14-day withdrawal period, and I acknowledge that if I withdraw I will have to pay for the part of the service already provided.')}</span>
      </label>
      {error && <p role="alert" className="text-sm" style={{ color: 'var(--vert)' }}>{error}</p>}
      <button onClick={valider} disabled={!pret} className="bouton" style={{ opacity: pret ? 1 : .5 }}>
        {PAIEMENT_REEL ? t('Commander avec obligation de paiement', 'Order with obligation to pay') : t('Payer avec la carte de test', 'Pay with the test card')}
      </button>
      <Link href="/tarifs" className="text-center lien note">{t('Changer de formule', 'Choose another plan')}</Link>
    </div>
  )
}

export function Commande({ stripe, mensuel = false, actif = false, prix }: { stripe: boolean; mensuel?: boolean; actif?: boolean; prix: Prix }) { return <Suspense><Paiement stripe={stripe} mensuel={mensuel} actif={actif} prix={prix} /></Suspense> }
