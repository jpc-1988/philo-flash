// Incidents à regarder à la main : dans le journal de Vercel, et dans la table « alertes » (migration 0013), qui les garde.
import { admin } from '@/lib/paiement-serveur'

/** Ne lève jamais d'erreur : une alerte non notée ne doit pas faire échouer un paiement ni une séance. ref : identifiant Stripe ou nom de plafond, aucune donnée d'élève. */
export async function alerter(code: string, ref = '') {
  console.error(code, ref)
  try {
    const { error } = await admin().rpc('noter_alerte', { p_code: code, p_ref: ref })
    if (error) console.error('noter_alerte', error)
  } catch (e) { console.error('noter_alerte', e) }
}
