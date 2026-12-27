import { utilisateur } from '@/lib/chat-server'
import { abonnementIntrouvable, admin, stripe } from '@/lib/paiement-serveur'

export const runtime = 'nodejs'

// Résiliation en ligne de l'abonnement mensuel. Par défaut l'accès reste ouvert jusqu'à la fin du mois payé ;
// { immediat: true } arrête tout de suite (utilisé avant la suppression du compte).
// Sans abonnement Stripe, répond { simule: true } : le navigateur passe par le parcours simulé.
export async function POST(req: Request) {
  const { supabase, user } = await utilisateur()
  if (!user) return new Response('Non connecté', { status: 401 })
  const { immediat } = (await req.json().catch(() => null)) ?? {}
  const { data, error: lecture } = await supabase.from('subscriptions').select('stripe_subscription_id, status').eq('user_id', user.id).maybeSingle()
  // Une lecture ratée ne doit pas passer pour « aucun abonnement » : le compte serait supprimé et l'abonnement encore prélevé.
  if (lecture) { console.error('subscriptions', lecture); return new Response('Erreur du service', { status: 500 }) }
  const s = stripe()
  if (!data?.stripe_subscription_id) return Response.json({ simule: true })
  // Abonnement réel mais clé Stripe absente : répondre « rien à arrêter » laisserait supprimer le compte et continuer les prélèvements.
  if (!s) { console.error('résiliation impossible : STRIPE_SECRET_KEY absente'); return new Response('Paiement non configuré', { status: 503 }) }
  if (data.status === 'cancelled') return Response.json({ ok: true })
  try {
    let arrete = !!immediat
    try {
      if (immediat) await s.subscriptions.cancel(data.stripe_subscription_id)
      else await s.subscriptions.update(data.stripe_subscription_id, { cancel_at_period_end: true })
    } catch (e) {
      // Déjà supprimé chez Stripe : sans cette exception, l'élève ne pourrait plus jamais supprimer son compte.
      if (!abonnementIntrouvable(e)) throw e
      arrete = true
    }
    // Le webhook confirmera ; on écrit tout de suite pour que la page Compte soit à jour. Un accès suspendu (impayé, litige) ne se rouvre pas ainsi.
    const { error } = await admin().from('subscriptions').update({ status: arrete ? 'cancelled' : data.status === 'active' ? 'cancelling' : data.status }).eq('user_id', user.id).eq('stripe_subscription_id', data.stripe_subscription_id) // pas la formule prise entre-temps
    if (error) console.error('résiliation faite chez Stripe, base non mise à jour', error)
    return Response.json({ ok: true })
  } catch (e) {
    console.error('stripe résiliation', e)
    return new Response('La résiliation n’a pas pu être enregistrée.', { status: 502 })
  }
}
