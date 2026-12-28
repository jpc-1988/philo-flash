import type Stripe from 'stripe'
import { abonnementDuPaiement, abonnementIntrouvable, admin, etatAbonnement, etatPaiement, stripe } from '@/lib/paiement-serveur'
import { alerter } from '@/lib/alertes'
import { finPack } from '@/lib/offres'

export const runtime = 'nodejs'

const id = (x: string | { id: string } | null | undefined) => (typeof x === 'string' ? x : x?.id ?? null)

// Stripe appelle cette route après chaque paiement, renouvellement, résiliation, remboursement ou contestation. C'est lui qui ouvre et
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
    const arreter = (abonnement: string) => s.subscriptions.cancel(abonnement).catch(e => { if (!abonnementIntrouvable(e)) throw e })
    if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
      const session = event.data.object
      const user = session.client_reference_id, plan = session.metadata?.plan
      if (session.payment_status === 'unpaid' || !user || (plan !== 'mensuel' && plan !== 'pack')) return new Response('ignoré')
      const paiement = id(session.payment_intent)
      // La fin du pack se compte depuis le paiement (l'événement, dont la date ne change pas s'il est rejoué) : une page de paiement ouverte
      // le 15 juillet au soir et payée après minuit donnerait sinon un accès déjà terminé.
      // Pack : une contestation peut arriver avant la commande, et une commande déjà remboursée peut être rejouée. On relit le paiement.
      const ligne = plan === 'mensuel'
        ? { ...etatAbonnement(await s.subscriptions.retrieve(id(session.subscription)!)), stripe_subscription_id: id(session.subscription), stripe_payment_intent: null }
        : { status: (paiement && await etatPaiement(s, paiement)) || 'active', current_period_end: finPack(new Date(event.created * 1000)), stripe_subscription_id: null, stripe_payment_intent: paiement }
      // Une nouvelle commande remplace l'abonnement précédent (passage du mensuel au pack, ou nouvel abonnement après un
      // prélèvement échoué) : l'ancien s'arrête tout de suite, pour qu'il n'y ait jamais deux prélèvements.
      const { data: avant, error: lecture } = await db.from('subscriptions').select('plan, current_period_end, stripe_subscription_id, stripe_payment_intent, status').eq('user_id', user).maybeSingle()
      if (lecture) throw lecture // sans l'ancien abonnement, on ne saurait pas l'arrêter : Stripe réessaiera
      // Stripe peut rejouer un ancien événement : une commande terminée, remboursée ou contestée n'écrase pas la formule prise depuis.
      const autre = avant && (avant.stripe_subscription_id !== ligne.stripe_subscription_id || avant.stripe_payment_intent !== ligne.stripe_payment_intent)
      if (autre && ['cancelled', 'litige', 'rembourse'].includes(ligne.status) && ['active', 'cancelling', 'impaye', 'litige'].includes(avant.status)) return new Response('ignoré')
      // Un pack en cours n'est jamais remplacé : la page de commande le refuse, donc c'est une seconde page de paiement restée ouverte, ou l'événement
      // d'un ancien abonnement arrivé en retard. On garde le pack, on arrête l'abonnement, et le paiement en trop est signalé.
      if (autre && avant.plan === 'pack' && avant.status === 'active' && new Date(avant.current_period_end) > new Date()) {
        if (ligne.stripe_subscription_id) await arreter(ligne.stripe_subscription_id)
        await alerter('PAIEMENT À VÉRIFIER, peut-être à rembourser : commande reçue alors qu’un pack est en cours', session.id)
        return new Response('pack conservé')
      }
      if (avant?.stripe_subscription_id && avant.stripe_subscription_id !== ligne.stripe_subscription_id && avant.status !== 'cancelled') {
        await arreter(avant.stripe_subscription_id)
        if (plan === 'mensuel' && avant.status === 'active') await alerter('PAIEMENT À VÉRIFIER, peut-être à rembourser : deux abonnements commandés à la suite', session.id)
      }
      const { error } = await db.from('subscriptions').upsert({ user_id: user, plan, stripe_customer_id: id(session.customer), ...ligne })
      if (error?.code === '23503') { // compte supprimé pendant que la page de paiement était ouverte
        if (ligne.stripe_subscription_id) await arreter(ligne.stripe_subscription_id)
        await alerter('PAIEMENT À REMBOURSER : compte supprimé avant la fin de la commande', session.id)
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
      const etat = etatAbonnement(sub, !actuel)
      const { error } = await db.from('subscriptions')
        .update(etat).eq('stripe_subscription_id', sub.id).not('status', 'in', '(litige,rembourse)') // fermé par un remboursement ou un litige : le reste
      if (error) throw error
      // Compte effacé sans passer par la page Compte (tableau de bord Supabase, par exemple) : sans cela, la carte serait débitée chaque mois.
      if (etat.status !== 'cancelled' && sub.metadata?.user_id) {
        const { error: compte } = await db.auth.admin.getUserById(sub.metadata.user_id)
        if (compte?.code === 'user_not_found') { await arreter(sub.id); await alerter('ABONNEMENT SANS COMPTE : arrêté', sub.id) }
        else if (compte) throw compte
        // Deux commandes traitées au même instant : la base n'en retient qu'une, l'autre abonnement serait débité sans que l'élève le voie.
        // Au moins une heure après sa création, pour ne pas arrêter un abonnement dont la commande est encore en route.
        else if (sub.created < Date.now() / 1000 - 3600) {
          const { data: formule, error: lecture } = await db.from('subscriptions').select('stripe_subscription_id').eq('user_id', sub.metadata.user_id).maybeSingle()
          if (lecture) throw lecture
          if (formule?.stripe_subscription_id !== sub.id) {
            await alerter('PAIEMENT À VÉRIFIER, peut-être à rembourser : abonnement inconnu de la base', sub.id)
            if (formule) await arreter(sub.id) // sans aucune formule, c'est la commande elle-même qui n'est pas arrivée : à regarder, pas à arrêter
          }
        }
      }
    } else if (event.type === 'charge.refunded' || event.type.startsWith('charge.dispute.')) {
      const paiement = id((event.data.object as Stripe.Charge | Stripe.Dispute).payment_intent)
      if (!paiement) return new Response('ignoré')
      const [etat, abonnement] = await Promise.all([etatPaiement(s, paiement), abonnementDuPaiement(s, paiement)])
      // Seule la formule réglée par CE paiement est touchée : rembourser un ancien achat ne ferme pas une formule prise depuis.
      const [colonne, valeur] = abonnement ? ['stripe_subscription_id', abonnement] : ['stripe_payment_intent', paiement]
      // Contestation gagnée : le pack est rendu ; l'abonnement, lui, a été arrêté à l'ouverture du litige et ne reprend pas.
      const { error } = etat ? await db.from('subscriptions').update({ status: etat }).eq(colonne, valeur)
        : await db.from('subscriptions').update({ status: abonnement ? 'cancelled' : 'active' }).eq(colonne, valeur).eq('status', 'litige')
      if (error) throw error
      if (etat && abonnement) await arreter(abonnement) // plus aucun prélèvement sur une carte contestée ou remboursée
    }
    return new Response('ok')
  } catch (e) {
    console.error('webhook stripe', event.type, e)
    return new Response('Erreur', { status: 500 }) // Stripe réessaiera
  }
}
