import { utilisateur } from '@/lib/chat-server'
import { admin, etatAbonnement, stripe } from '@/lib/paiement-serveur'

export const runtime = 'nodejs'

// Reprise d'un abonnement mensuel résilié mais pas encore arrivé à son terme : on annule la résiliation,
// sans nouveau paiement (le mois en cours est déjà payé ; le renouvellement reprend à l'échéance).
// Sans abonnement Stripe, répond { simule: true } : le navigateur renvoie vers la commande simulée.
export async function POST() {
  const { supabase, user } = await utilisateur()
  if (!user) return new Response('Non connecté', { status: 401 })
  const { data, error: lecture } = await supabase.from('subscriptions').select('stripe_subscription_id, status').eq('user_id', user.id).maybeSingle()
  if (lecture) { console.error('subscriptions', lecture); return new Response('Erreur du service', { status: 500 }) }
  const s = stripe()
  if (!s || !data?.stripe_subscription_id) return Response.json({ simule: true })
  if (data.status !== 'cancelling') return new Response('Rien à reprendre', { status: 409 })
  try {
    const sub = await s.subscriptions.update(data.stripe_subscription_id, { cancel_at_period_end: false })
    // Le webhook confirmera ; on écrit tout de suite pour que la page Compte soit à jour.
    const { error } = await admin().from('subscriptions').update(etatAbonnement(sub)).eq('user_id', user.id).eq('stripe_subscription_id', data.stripe_subscription_id)
    if (error) console.error('reprise faite chez Stripe, base non mise à jour', error)
    return Response.json({ ok: true })
  } catch (e) {
    console.error('stripe reprise', e)
    return new Response('La reprise n’a pas pu être enregistrée.', { status: 502 })
  }
}
