import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { traduction } from '@/lib/langue-serveur'
import { Actualiser } from '@/components/Actualiser'
import { LogoutButton } from '@/components/LogoutButton'
import { BoutonReprendre, BoutonResilier, SupprimerCompte } from '@/components/ActionsCompte'
import { paiementEnAttente, stripe } from '@/lib/paiement-serveur'
import { euros, GRATUITES, PAIEMENT_REEL, textesOffre, trouverOffre, type EtatAcces } from '@/lib/offres'

export const dynamic = 'force-dynamic'

const CONTACT = process.env.NEXT_PUBLIC_CONTACT_EMAIL
const jourDans = (locale: string) => (d: string | null) => d ? new Date(d).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' }) : ''

export default async function ComptePage({ searchParams }: { searchParams: Promise<{ commande?: string }> }) {
  const { commande } = await searchParams
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { count, error: plans } = await supabase.from('sessions').select('*', { count: 'exact', head: true })
  const { data, error } = await supabase.rpc('etat_acces', { p_gratuites: GRATUITES })
  if (plans || error) throw plans ?? error // une panne ne doit pas s'afficher comme un compte vide
  const etat = data as EtatAcces | null
  const f = etat?.formule
  // Retour de la page de paiement : Stripe dit si la commande est déjà dans la base. L'ancien état (prélèvement échoué, mois résilié…) ne suffit pas à le savoir.
  let attente = false
  if (commande === 'ok' && user) {
    try { const s = stripe(); attente = !!s && await paiementEnAttente(s, supabase, user) } catch (e) { console.error('paiementEnAttente', e); attente = !etat?.acces }
  }
  const offre = trouverOffre(f?.plan), pack = trouverOffre('pack')!
  const { l, t } = await traduction()
  const jour = jourDans(l === 'en' ? 'en-GB' : 'fr-FR')
  const x = offre && textesOffre(offre, l)
  const r = etat?.gratuites_restantes ?? 0

  return (
    <div className="flex flex-col gap-6">
      <h1 className="titre text-3xl">{t('Compte', 'Account')}</h1>
      {attente
        ? <p className="bloc" role="status">{t('Paiement reçu. Ta formule s’active dans quelques secondes. Si rien ne change après une minute, recharge cette page ; ne paie pas une seconde fois.', 'Payment received. Your plan will be active in a few seconds. If nothing changes after a minute, reload this page; do not pay a second time.')}<Actualiser /></p>
        : commande === 'ok' && etat?.acces && f?.status === 'active' && <p className="bloc" role="status">{t('Ta formule est active. Bon entraînement !', 'Your plan is active. Enjoy your practice!')}</p>}
      <div className="bloc">
        <p><b>{t('Email :', 'Email:')}</b> {user?.email || t('compte de démonstration, sans email', 'demonstration account, no email')}</p>
        <p><b>{t('Plans sauvegardés :', 'Saved outlines:')}</b> {count ?? 0}</p>
      </div>

      {/* Pendant l'attente, l'ancien état (« prélèvement échoué, commander à nouveau ») contredirait le paiement reçu. */}
      {!attente && <div className="flex flex-col gap-3 bloc">
        <p className="titre text-xl">{t('Ma formule', 'My plan')}</p>
        {etat?.invite ? (
          <p>{etat.acces ? (l === 'en' ? `Guest access, complete and free, until ${jour(f?.fin ?? null)}.` : `Accès invité, complet et gratuit, jusqu’au ${jour(f?.fin ?? null)}.`) : t('Ton accès invité est terminé. Merci de ta visite.', 'Your guest access has ended. Thank you for visiting.')}</p>
        ) : etat?.acces && offre && x ? (
          <>
            <p><b>{x.nom}</b>, {x.periode}{!PAIEMENT_REEL && t(' (mode test, rien n’est débité)', ' (test mode, nothing is charged)')}</p>
            {f?.plan === 'pack' && <p>{t('Accès jusqu’au', 'Access until')} {jour(f.fin)}.</p>}
            {f?.plan === 'mensuel' && f.status === 'active' && <><p>{t('Prochain renouvellement le', 'Next renewal on')} {jour(f.fin)}.</p><BoutonResilier /></>}
            {f?.plan === 'mensuel' && f.status === 'cancelling' && <><p>{t('Abonnement résilié. Ton accès reste ouvert jusqu’au', 'Subscription cancelled. Your access stays open until')} {jour(f.fin)}.</p><BoutonReprendre /></>}
            {f?.plan === 'mensuel' && <Link href="/paiement?offre=pack" className="lien self-start">{l === 'en' ? `Switch to “${pack.en.nom}” (${euros(pack.centimes, l)}, one payment)` : `Passer à la formule «\u00a0${pack.nom}\u00a0» (${pack.prix} en une fois)`}</Link>}
          </>
        ) : f?.plan === 'mensuel' && f.status === 'impaye' ? (
          <>
            <p>{t('Le dernier prélèvement de ton abonnement mensuel a échoué : ton accès payant est suspendu. Un nouvel essai de prélèvement aura lieu automatiquement ; s’il réussit, ton accès revient tout seul.', 'The last payment for your monthly subscription failed: your paid access is suspended. The payment will be tried again automatically; if it succeeds, your access comes back without any action from you.')}</p>
            <BoutonResilier immediat />
            <Link href="/tarifs" className="lien self-start">{t('Commander à nouveau avec un autre moyen de paiement', 'Order again with another payment method')}</Link>
          </>
        ) : f?.status === 'litige' ? (
          <p>{t('Le paiement de ta formule a été contesté auprès de la banque : ton accès payant est suspendu et plus rien n’est prélevé. Si c’est une erreur, écris-nous', 'The payment for your plan was disputed with the bank: your paid access is suspended and nothing more will be charged. If this is a mistake, write to us')}{CONTACT && <>{t(' : ', ': ')}<a href={`mailto:${CONTACT}`} className="underline">{CONTACT}</a></>}.</p>
        ) : (
          <>
            {f?.status === 'rembourse' && <p>{t('Ta formule a été remboursée : l’accès payant est terminé et plus rien n’est prélevé.', 'Your plan was refunded: paid access has ended and nothing more will be charged.')}</p>}
            {etat?.adresse_deja_servie && <p>{t('Les dilemmes gratuits ont déjà été utilisés avec cette adresse, sur un autre compte.', 'The free dilemmas have already been used with this address, on another account.')}</p>}
            <p>{l === 'en'
              ? `Discovery: ${etat ? `${r} of ${GRATUITES} free dilemmas left` : `${GRATUITES} free dilemmas`}.`
              : `Découverte\u00a0: ${etat ? `${r} dilemme${r > 1 ? 's' : ''} gratuit${r > 1 ? 's' : ''} restant${r > 1 ? 's' : ''} sur ${GRATUITES}` : `${GRATUITES} dilemmes gratuits`}.`}</p>
            <Link href="/tarifs" className="bouton self-start">{t('Voir les formules', 'See the plans')}</Link>
          </>
        )}
      </div>}

      <div className="flex flex-col gap-3 bloc">
        <p className="titre text-xl">{t('Mes données', 'My data')}</p>
        <p className="text-sm">{t('Ta conversation est gardée tant que le dilemme n’est pas terminé, pour que tu puisses la reprendre, puis effacée dès que ton plan est enregistré. Ton plan (qui reprend tes phrases) et tes fiches sont gardés jusqu’à ce que tu les supprimes, ou jusqu’à l’effacement automatique du compte : après deux ans sans activité, ou 30 jours après la fin de l’accès pour un compte de démonstration. Pendant la séance, tes messages sont transmis à Anthropic, qui génère les réponses.', 'Your conversation is kept until the dilemma is finished, so that you can resume it, then erased as soon as your outline is saved. Your outline (which quotes your sentences) and your author notes are kept until you delete them, or until the account is deleted automatically: after two years with no activity, or 30 days after access ends for a demonstration account. During the session your messages are sent to Anthropic, which generates the replies.')}</p>
        <a href="/api/export" className="self-start lien note">{t('Télécharger toutes mes données', 'Download all my data')}</a>
        <SupprimerCompte />
      </div>

      <LogoutButton />
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm" style={{ color: 'var(--gris)' }}>
        <Link href="/legal" className="underline">{t('Mentions légales et confidentialité', 'Legal notice and privacy')}</Link>
        <Link href="/legal/cgv" className="underline">{t('Conditions générales de vente', 'Terms of sale')}</Link>
        <Link href={l === 'en' ? '/behind-the-scenes' : '/coulisses'} className="underline">{t('Comment c’est construit', 'How it is built')}</Link>
      </div>
    </div>
  )
}
