// Paiement par Stripe (Checkout hébergé). Trois états, selon les variables d'environnement :
//   1. STRIPE_SECRET_KEY absente      → commandes fermées.
//   2. clé de test (sk_test_…)        → vrai parcours Stripe dans son bac à sable, carte de test 4242…, rien n'est débité.
//   3. clé réelle                     → refusée sans NEXT_PUBLIC_PAIEMENT_REEL=1 ; et avec cette variable, c'est la clé de test qui est refusée.
// La table subscriptions n'est écrite que par le serveur (clé de service Supabase) : le webhook, et par avance la résiliation et la reprise.
import Stripe from 'stripe'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { PAIEMENT_REEL } from './offres'

/** La clé doit correspondre au mode annoncé par les pages : jamais de débit réel sous « mode test », jamais de faux achat sous « commande avec obligation de paiement ». */
export function refusDeCle(cle: string, reel: boolean): string | null {
  const test = /^(sk|rk)_test_/.test(cle)
  if (!reel && !test) return 'Clé Stripe réelle refusée : NEXT_PUBLIC_PAIEMENT_REEL ne vaut pas 1.'
  if (reel && test) return 'Clé Stripe de test refusée : NEXT_PUBLIC_PAIEMENT_REEL vaut 1.'
  return null
}

export function stripe(): Stripe | null {
  const cle = process.env.STRIPE_SECRET_KEY?.trim() // un espace ou un retour à la ligne collé avec la clé la rend inutilisable
  if (!cle) return null
  if (!/^[\x21-\x7e]+$/.test(cle)) throw new Error('STRIPE_SECRET_KEY contient un caractère invalide (clé copiée masquée ou incomplète ?).')
  const refus = refusDeCle(cle, PAIEMENT_REEL)
  if (refus) throw new Error(refus)
  return new Stripe(cle)
}

/** Client Supabase avec la clé de service : contourne la RLS. À n'utiliser que côté serveur, après vérification. */
export function admin(): SupabaseClient {
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!cle) throw new Error('SUPABASE_SERVICE_ROLE_KEY manquante')
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, cle, { auth: { persistSession: false, autoRefreshToken: false } })
}

/** L'abonnement n'existe plus chez Stripe (déjà supprimé) : rien à arrêter, ce n'est pas un échec. */
export const abonnementIntrouvable = (e: unknown) => (e as { code?: string } | null)?.code === 'resource_missing'

/**
 * Où en est un paiement chez Stripe : 'litige' (contesté à la banque, décision en attente), 'rembourse' (remboursé, ou contestation perdue)
 * ou null (l'argent est là). On relit Stripe au lieu de croire l'événement reçu : les événements arrivent dans le désordre et se rejouent.
 * Un remboursement partiel ferme aussi l'accès (rétractation au prorata, CGV art. 7), sauf si le paiement porte la métadonnée
 * « garder_acces », à poser dans Stripe avant de rembourser : geste commercial, service interrompu (CGV art. 9).
 */
export async function etatPaiement(s: Stripe, paiement: string): Promise<'litige' | 'rembourse' | null> {
  const [pi, litiges] = await Promise.all([
    s.paymentIntents.retrieve(paiement, { expand: ['latest_charge'] }),
    s.disputes.list({ payment_intent: paiement, limit: 100 }),
  ])
  if (litiges.data.some(d => d.status === 'lost')) return 'rembourse'
  // warning_* : simple demande de renseignements de la banque, aucun argent repris. Un état inconnu compte comme un litige ouvert.
  if (litiges.data.some(d => d.status !== 'won' && d.status !== 'prevented' && !d.status.startsWith('warning_'))) return 'litige'
  const c = pi.latest_charge as Stripe.Charge | null
  if (!c?.amount_refunded) return null
  return c.amount_refunded < c.amount && pi.metadata.garder_acces ? null : 'rembourse'
}

const id = (x: string | { id: string } | null | undefined) => (typeof x === 'string' ? x : x?.id)
/**
 * Vrai si l'élève a payé, depuis moins d'un jour, une commande que la base ne connaît pas encore (l'avis de Stripe est en route, ou en échec).
 * La page Compte l'annonce au lieu de l'ancien état, et une nouvelle commande est refusée : elle serait débitée en plus.
 */
export async function paiementEnAttente(s: Stripe, db: SupabaseClient, user: { id: string; email?: string }): Promise<boolean> {
  if (!user.email) return false
  const [{ data: payees }, { data: ligne, error }] = await Promise.all([
    s.checkout.sessions.list({ customer_details: { email: user.email }, status: 'complete', created: { gte: Math.floor(Date.now() / 1000) - 86_400 }, limit: 100 }),
    db.from('subscriptions').select('stripe_subscription_id, stripe_payment_intent').eq('user_id', user.id).maybeSingle(),
  ])
  if (error) throw error
  // Stripe donne la plus récente d'abord : si celle-là est connue, les précédentes ont été traitées ou remplacées.
  const c = payees.find(p => p.client_reference_id === user.id && p.payment_status !== 'unpaid' && (p.subscription || p.payment_intent))
  if (!c) return false
  return c.subscription ? id(c.subscription) !== ligne?.stripe_subscription_id : id(c.payment_intent) !== ligne?.stripe_payment_intent
}

/** L'abonnement réglé par ce paiement (premier mois ou renouvellement), ou null pour un pack. */
export async function abonnementDuPaiement(s: Stripe, paiement: string): Promise<string | null> {
  const { data } = await s.invoicePayments.list({ payment: { type: 'payment_intent', payment_intent: paiement }, expand: ['data.invoice'] })
  const abo = (data[0]?.invoice as Stripe.Invoice | undefined)?.parent?.subscription_details?.subscription
  return typeof abo === 'string' ? abo : abo?.id ?? null
}

/** Traduit un abonnement Stripe en ligne de la table subscriptions. */
export function etatAbonnement(sub: Stripe.Subscription, supprime = false) {
  const fins = sub.items.data.map(i => i.current_period_end).filter(Boolean)
  const fin = fins.length ? new Date(Math.max(...fins) * 1000).toISOString() : null
  const fini = supprime || ['canceled', 'incomplete', 'incomplete_expired'].includes(sub.status)
  // past_due : le renouvellement a échoué et Stripe réessaie (unpaid : il n'essaie plus, mais l'abonnement existe encore, donc on doit pouvoir l'arrêter). L'accès est suspendu tant que le paiement n'est pas passé
  // (acces_actif n'ouvre que pour 'active' et 'cancelling') ; s'il passe, Stripe renvoie 'active' et l'accès revient.
  const status = fini ? 'cancelled' : ['past_due', 'unpaid', 'paused'].includes(sub.status) ? 'impaye' : sub.cancel_at_period_end || sub.cancel_at ? 'cancelling' : 'active'
  return { status, current_period_end: fin }
}
