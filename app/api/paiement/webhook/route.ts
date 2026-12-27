import type Stripe from 'stripe'
import { abonnementIntrouvable, admin, etatAbonnement, finPack, stripe } from '@/lib/paiement-serveur'

export const runtime = 'nodejs'

const id = (x: string | { id: string } | null | undefined) => (typeof x === 'string' ? x : x?.id ?? null)

// Stripe appelle cette route après chaque paiement, renouvellement ou résiliation. C'est lui qui ouvre et
// ferme l'accès (résilier et reprendre n'écrivent que par avance l'état qu'il confirmera). La signature prouve que l'appel vient bien de Stripe.
export async function POST(req: Request) {
  const s = stripe()
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  if (!s || !secret) return new Response('Paiement non configuré', { status: 503 })
  let event: Stripe.Event
  try {
    event = s.webhooks.constructEvent(await req.text(), req.headers.get('stripe-signature') ?? '', secret)
  } catch {
    return new Response('Signature invalide', { status: 400 })
  }

  try {
    const db = admin()
    if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
      const session = event.data.object
      const user = session.client_reference_id, plan = session.metadata?.plan
      if (session.payment_status === 'unpaid' || !user || (plan !== 'mensuel' && plan !== 'pack')) return new Response('ignoré')
      const ligne = plan === 'mensuel'
        ? { ...etatAbonnement(await s.subscriptions.retrieve(id(session.subscription)!)), stripe_subscription_id: id(session.subscription) }
        : { status: 'active', current_period_end: finPack(new Date(session.created * 1000)), stripe_subscription_id: null }
      // Une nouvelle commande remplace l'abonnement précédent (passage du mensuel au pack, ou nouvel abonnement après un
      // prélèvement échoué) : l'ancien s'arrête tout de suite, pour qu'il n'y ait jamais deux prélèvements.
      const { data: avant, error: lecture } = await db.from('subscriptions').select('stripe_subscription_id, status').eq('user_id', user).maybeSingle()
      if (lecture) throw lecture // sans l'ancien abonnement, on ne saurait pas l'arrêter : Stripe réessaiera
      // Stripe peut rejouer un ancien événement : un abonnement déjà terminé n'écrase pas la formule prise depuis.
      if (avant && ligne.status === 'cancelled' && avant.stripe_subscription_id !== ligne.stripe_subscription_id) return new Response('ignoré')
      if (avant?.stripe_subscription_id && avant.stripe_subscription_id !== ligne.stripe_subscription_id && avant.status !== 'cancelled')
        await s.subscriptions.cancel(avant.stripe_subscription_id).catch(e => { if (!abonnementIntrouvable(e)) throw e })
      const { error } = await db.from('subscriptions').upsert({ user_id: user, plan, stripe_customer_id: id(session.customer), ...ligne })
      if (error?.code === '23503') { // compte supprimé pendant que la page de paiement était ouverte
        if (ligne.stripe_subscription_id) await s.subscriptions.cancel(ligne.stripe_subscription_id).catch(e => { if (!abonnementIntrouvable(e)) throw e })
        console.error('PAIEMENT À REMBOURSER : compte supprimé avant la fin de la commande', session.id)
        return new Response('compte supprimé')
      }
      if (error) throw error
    } else if (event.type === 'customer.subscription.updated' || event.type === 'customer.subscription.deleted') {
      // Stripe ne garantit pas l'ordre des événements : un « updated » en retard rouvrirait un abonnement déjà arrêté. On relit l'état actuel.
      const recu = event.data.object
      const actuel = event.type === 'customer.subscription.deleted' ? null
        : await s.subscriptions.retrieve(recu.id).catch(e => { if (abonnementIntrouvable(e)) return null; throw e })
      const sub = actuel ?? recu
      // On ne touche que la ligne liée à CET abonnement : un ancien abonnement ne doit pas écraser une formule plus récente.
      const { error } = await db.from('subscriptions')
        .update(etatAbonnement(sub, !actuel)).eq('stripe_subscription_id', sub.id)
      if (error) throw error
    }
    return new Response('ok')
  } catch (e) {
    console.error('webhook stripe', event.type, e)
    return new Response('Erreur', { status: 500 }) // Stripe réessaiera
  }
}
