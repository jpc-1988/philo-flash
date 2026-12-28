// Un faux Stripe : sa page de paiement et ce que le site lui demande. Les avis (webhook) partent quand le test le décide, signés comme les vrais.
// Il répond d'après la documentation de Stripe : il ne prouve pas que Stripe se comporte ainsi (vérifié à part dans son bac à sable).
import { createServer } from 'node:http'
import Stripe from 'stripe'

type Commande = { id: string; montant: number; client: string; email: string; plan: string; payee: boolean; expiree: boolean; retour: string; abonnement: string | null; paiement: string | null; rembourse: number }
export function fauxStripe(webhook: string) {
  const secret = 'whsec_essai', vrai = new Stripe('sk_test_essai')
  const commandes: Commande[] = [], abonnements = new Map<string, { status: string; cancel_at_period_end: boolean; client: string }>()
  const page = (c: Commande) => ({ id: c.id, object: 'checkout.session', client_reference_id: c.client, metadata: { user_id: c.client, plan: c.plan }, payment_status: c.payee ? 'paid' : 'unpaid', customer: 'cus_1', subscription: c.payee ? c.abonnement : null, payment_intent: c.payee ? c.paiement : null, url: `http://localhost:54397/payer/${c.id}` })
  const abo = (id: string) => { const a = abonnements.get(id)!; return { id, object: 'subscription', status: a.status, cancel_at: null, cancel_at_period_end: a.cancel_at_period_end, created: Math.floor(Date.now() / 1000), metadata: { user_id: a.client }, items: { data: [{ current_period_end: Math.floor(Date.now() / 1000) + 30 * 86_400 }] } } }
  const liste = (data: unknown[]) => ({ object: 'list', data, has_more: false })

  const serveur = createServer(async (r, s) => {
    let texte = ''; for await (const m of r) texte += m
    const url = new URL(r.url!, 'http://x'), p = new URLSearchParams(texte), q = url.searchParams
    const morceaux = url.pathname.split('/').filter(Boolean), dernier = morceaux.at(-1)!
    const json = (o: unknown, code = 200) => s.writeHead(code, { 'content-type': 'application/json' }).end(JSON.stringify(o))
    if (dernier === 'favicon.ico') return s.writeHead(404).end()
    if (morceaux[0] === 'payer') {
      const c = commandes.find(x => x.id === dernier)!
      if (r.method === 'GET') return s.writeHead(200, { 'content-type': 'text/html' }).end('<form method="post"><button>Payer</button></form>')
      c.payee = true; if (c.abonnement) abonnements.set(c.abonnement, { status: 'active', cancel_at_period_end: false, client: c.client })
      return s.writeHead(303, { location: c.retour }).end()
    }
    const chemin = morceaux.slice(1).join('/')
    if (chemin === 'checkout/sessions' && r.method === 'POST') {
      const n = commandes.length + 1, mensuel = p.get('mode') === 'subscription'
      commandes.push({ id: `cs_${n}`, montant: Number(p.get('line_items[0][price_data][unit_amount]')), client: p.get('client_reference_id')!, email: p.get('customer_email')!, plan: p.get('metadata[plan]')!, payee: false, expiree: false, retour: p.get('success_url')!, abonnement: mensuel ? `sub_${n}` : null, paiement: mensuel ? null : `pi_${n}`, rembourse: 0 })
      return json(page(commandes[n - 1]))
    }
    if (chemin === 'checkout/sessions') return json(liste(commandes.filter(c => c.email === q.get('customer_details[email]') && (q.get('status') === 'complete' ? c.payee : !c.payee && !c.expiree)).reverse().map(page)))
    if (dernier === 'expire') { const c = commandes.find(x => x.id === morceaux.at(-2))!; c.expiree = true; return json(page(c)) }
    if (morceaux[1] === 'subscriptions' && abonnements.has(dernier)) {
      const a = abonnements.get(dernier)!
      if (r.method === 'DELETE') a.status = 'canceled'
      if (p.has('cancel_at_period_end')) a.cancel_at_period_end = p.get('cancel_at_period_end') === 'true'
      return json(abo(dernier))
    }
    if (morceaux[1] === 'payment_intents') { const c = commandes.find(x => x.paiement === dernier)!; return json({ id: dernier, metadata: {}, latest_charge: { amount: c.montant, amount_refunded: c.rembourse } }) }
    if (chemin === 'disputes' || chemin === 'invoice_payments') return json(liste([]))
    console.error('faux Stripe : appel non prévu', r.method, r.url); json({ error: { type: 'invalid_request_error', message: 'non prévu' } }, 400)
  })

  async function avertir(type: string, object: unknown) {
    const payload = JSON.stringify({ id: 'evt', type, created: Math.floor(Date.now() / 1000), data: { object } })
    const r = await fetch(webhook, { method: 'POST', body: payload, headers: { 'stripe-signature': vrai.webhooks.generateTestHeaderString({ payload, secret }) } })
    if (!r.ok) throw new Error(`webhook ${type} : ${r.status}`)
  }
  return {
    serveur, secret, commandes, abonnements,
    avertirCommande: () => avertir('checkout.session.completed', page(commandes.filter(c => c.payee).at(-1)!)),
    changer: (id: string, status: string) => { abonnements.get(id)!.status = status; return avertir('customer.subscription.updated', abo(id)) },
    rembourser: () => { const c = commandes.filter(x => x.payee).at(-1)!; c.rembourse = c.montant; return avertir('charge.refunded', { payment_intent: c.paiement }) },
  }
}
