// Paiement par Stripe (Checkout hébergé). Trois états, selon les variables d'environnement :
//   1. STRIPE_SECRET_KEY absente      → parcours simulé ; l'achat est fermé en base depuis la migration 0008 (voir README).
//   2. clé de test (sk_test_…)        → vrai parcours Stripe dans son bac à sable, carte de test 4242…, rien n'est débité.
//   3. clé réelle                     → refusée tant que PAIEMENT_REEL vaut false dans lib/offres.ts.
// La table subscriptions n'est écrite que par le serveur (clé de service Supabase) : le webhook, et par avance la résiliation et la reprise.
import Stripe from 'stripe'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { PAIEMENT_REEL } from './offres'

export function stripe(): Stripe | null {
  const cle = process.env.STRIPE_SECRET_KEY?.trim() // un espace ou un retour à la ligne collé avec la clé la rend inutilisable
  if (!cle) return null
  if (!/^[\x21-\x7e]+$/.test(cle)) throw new Error('STRIPE_SECRET_KEY contient un caractère invalide (clé copiée masquée ou incomplète ?).')
  if (!PAIEMENT_REEL && !/^(sk|rk)_test_/.test(cle)) throw new Error('Clé Stripe réelle refusée : PAIEMENT_REEL vaut false.')
  return new Stripe(cle)
}

/** Client Supabase avec la clé de service : contourne la RLS. À n'utiliser que côté serveur, après vérification. */
export function admin(): SupabaseClient {
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!cle) throw new Error('SUPABASE_SERVICE_ROLE_KEY manquante')
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, cle, { auth: { persistSession: false, autoRefreshToken: false } })
}

/** Fin du pack : le 15 juillet qui suit, 23 h 59 à Paris (UTC+2 en été). */
export function finPack(maintenant = new Date()): string {
  const fin = (annee: number) => new Date(Date.UTC(annee, 6, 15, 21, 59, 59))
  const f = fin(maintenant.getUTCFullYear())
  return (f > maintenant ? f : fin(maintenant.getUTCFullYear() + 1)).toISOString()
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
