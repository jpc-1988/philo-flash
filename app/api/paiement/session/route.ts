import { utilisateur } from '@/lib/chat-server'
import { GRATUITES, trouverOffre, type EtatAcces } from '@/lib/offres'
import { plafondAtteint } from '@/lib/depenses'
import { paiementEnAttente, stripe } from '@/lib/paiement-serveur'

export const runtime = 'nodejs'

// Crée la page de paiement Stripe pour la formule choisie et renvoie son adresse.
export async function POST(req: Request) {
  const { supabase, user, refus } = await utilisateur()
  if (!user) return refus
  const { offre: id, centimes } = (await req.json().catch(() => null)) ?? {}
  const offre = trouverOffre(id)
  if (!offre) return new Response('Formule inconnue', { status: 400 })
  // Le montant débité est toujours celui du serveur. Si la page affichait un autre prix (palier franchi entre l'affichage
  // et le clic, ou page ouverte avant un changement de prix), on ne débite rien : le formulaire se recharge avec le prix en vigueur.
  if (centimes !== offre.centimes) return new Response('prix', { status: 409 })

  const s = stripe()
  if (!s) return new Response('ferme', { status: 503 })

  const { data, error } = await supabase.rpc('etat_acces', { p_gratuites: GRATUITES })
  if (error || !data) { console.error('etat_acces', error); return new Response('Erreur du service', { status: 500 }) } // sans cet état, un abonné pourrait payer deux fois
  const etat = data as EtatAcces
  // Un compte de démonstration n'a pas d'adresse : une fois déconnecté, personne ne pourrait plus résilier l'abonnement.
  if (etat.invite || user.is_anonymous) return new Response('invite', { status: 403 })
  // Seul changement permis avec une formule en cours : passer du mensuel au pack (le webhook arrête alors l'abonnement).
  const versPack = offre.id === 'pack' && etat.formule?.plan === 'mensuel' && !etat.invite
  if (etat.acces && !versPack) return new Response('Tu as déjà une formule en cours.', { status: 409 })
  // On ne vend pas un service fermé : au plafond de dépense, l'élève paierait pour lire « reviens demain ».
  const plafond = await plafondAtteint()
  if (plafond) return plafond

  const origine = new URL(req.url).origin
  const MARCHAND = process.env.STRIPE_MANAGED_PAYMENTS === '1'
  const abonnement = offre.id === 'mensuel'
  const meta = { user_id: user.id, plan: offre.id }
  try {
    if (await paiementEnAttente(s, supabase, user)) return new Response('en_attente', { status: 409 })
    // Une autre page de paiement restée ouverte (second onglet) est fermée : payées toutes les deux, elles feraient deux prélèvements.
    if (user.email) {
      const { data: ouvertes } = await s.checkout.sessions.list({ customer_details: { email: user.email }, status: 'open', limit: 100 })
      await Promise.all(ouvertes.filter(o => o.client_reference_id === user.id).map(o => s.checkout.sessions.expire(o.id).catch(e => console.error('stripe expire', e))))
    }
    const session = await s.checkout.sessions.create({
      mode: abonnement ? 'subscription' : 'payment',
      line_items: [{
        quantity: 1,
        price_data: {
          currency: 'eur',
          unit_amount: offre.centimes,
          tax_behavior: 'inclusive', // prix affichés TTC
          product_data: { name: `PhiloDilemme, ${offre.nom}`, tax_code: process.env.STRIPE_TAX_CODE || 'txcd_10105001' },
          ...(abonnement ? { recurring: { interval: 'month' as const } } : {}),
        },
      }],
      client_reference_id: user.id,
      customer_email: user.email || undefined, // vide pour un compte invité : Stripe refuse une adresse vide
      metadata: meta,
      expires_at: Math.floor(Date.now() / 1000) + 3600, // une heure, au lieu de 24 : le prix et la date de fin affichés restent vrais
      // Reçu par email (CGV, article 4). Abonnement : réglage du tableau de bord (README) ; marchand officiel : Stripe s'en charge. Jamais envoyé en mode test.
      ...(abonnement ? { subscription_data: { metadata: meta } } : MARCHAND ? {} : { payment_intent_data: { receipt_email: user.email } }),
      locale: 'fr',
      success_url: `${origine}/compte?commande=ok`,
      cancel_url: `${origine}/paiement?offre=${offre.id}`,
      // Stripe comme marchand officiel (vendeur légal, TVA, litiges) : à activer d'abord dans le tableau de bord Stripe.
      ...(MARCHAND ? { managed_payments: { enabled: true } } : {}),
    })
    return Response.json({ url: session.url })
  } catch (e) {
    console.error('stripe checkout', e)
    return new Response('La page de paiement n’a pas pu être ouverte.', { status: 502 })
  }
}
