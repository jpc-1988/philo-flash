// Webhook, commande et résiliation, avec un faux Stripe (sauf la signature, vérifiée par la vraie bibliothèque) et une fausse base.
import { before, beforeEach, mock, test } from 'node:test'
import assert from 'node:assert/strict'
import Stripe from 'stripe'
import * as reel from '../lib/paiement-serveur'

type Ligne = Record<string, unknown> | null
let ligne: Ligne, lectureEnPanne: boolean, annules: string[], annuler: (id: string) => Promise<unknown>, abonnements: Record<string, unknown>, compteSupprime: boolean, ecritureEnPanne: boolean, etat: { data: unknown; error: unknown }, commandes: { line_items: { price_data: { unit_amount: number } }[] }[]
const vrai = new Stripe('sk_test_x')
const db = { rpc: async () => etat, from: () => ({
  select: () => ({ eq: () => ({ maybeSingle: async () => (lectureEnPanne ? { data: null, error: { message: 'panne' } } : { data: ligne, error: null }) }) }),
  upsert: async (l: Ligne) => { if (compteSupprime || ecritureEnPanne) return { error: { code: compteSupprime ? '23503' : 'panne' } }; ligne = { ...ligne, ...l }; return { error: null } },
  update: (l: Ligne) => ({ eq: async (c: string, v: unknown) => { if (ligne?.[c] === v) ligne = { ...ligne, ...l }; return { error: null } } }),
}) }
const faux = {
  webhooks: vrai.webhooks,
  checkout: { sessions: { create: async (c: typeof commandes[0]) => { commandes.push(c); return { url: 'https://stripe' } } } },
  subscriptions: { retrieve: async (id: string) => { if (!abonnements[id]) throw Object.assign(new Error('No such subscription'), { code: 'resource_missing' }); return abonnements[id] }, cancel: (id: string) => annuler(id), update: async () => ({}) },
}
mock.module('../lib/paiement-serveur.ts', { namedExports: { ...reel, stripe: () => faux, admin: () => db } })
mock.module('../lib/chat-server.ts', { namedExports: { utilisateur: async () => ({ user: { id: 'u' }, supabase: db }) } })
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test'
type Route = (r: Request) => Promise<Response>
let webhook: Route, resilier: Route, session: Route
before(async () => { webhook = (await import('../app/api/paiement/webhook/route')).POST; resilier = (await import('../app/api/paiement/resilier/route')).POST; session = (await import('../app/api/paiement/session/route')).POST })

const abo = (status: string, plus = {}) => ({ id: 's', status, items: { data: [{ current_period_end: 1_800_000_000 }] }, ...plus })
const envoyer = (type: string, object: object, secret = 'whsec_test') => {
  const body = JSON.stringify({ type, data: { object } })
  return webhook(new Request('http://x', { method: 'POST', body, headers: { 'stripe-signature': vrai.webhooks.generateTestHeaderString({ payload: body, secret }) } }))
}
const commande = (plan: string, plus = {}) => envoyer('checkout.session.completed', { client_reference_id: 'u', payment_status: 'paid', metadata: { plan }, created: Date.UTC(2026, 11, 1) / 1000, customer: 'c', ...plus })

beforeEach(() => { ligne = null; lectureEnPanne = false; annules = []; abonnements = {}; compteSupprime = ecritureEnPanne = false; commandes = []; etat = { data: { acces: false }, error: null }; annuler = async id => { annules.push(id) }; mock.method(console, 'error', () => {}) })

test('mensuel puis pack : l’ancien abonnement est arrêté', async () => {
  abonnements.sub1 = abo('active')
  await commande('mensuel', { subscription: 'sub1' })
  assert.equal(ligne!.status, 'active')
  await commande('pack')
  assert.deepEqual(annules, ['sub1'])
  assert.equal(ligne!.plan, 'pack'); assert.equal(ligne!.stripe_subscription_id, null)
})

test('ancienne commande rejouée après le passage au pack : le pack n’est pas perdu', async () => {
  ligne = { user_id: 'u', plan: 'pack', status: 'active', stripe_subscription_id: null }
  abonnements.sub1 = abo('canceled')
  assert.equal((await commande('mensuel', { subscription: 'sub1' })).status, 200)
  assert.equal(ligne!.plan, 'pack'); assert.equal(ligne!.status, 'active')
})

test('pack rejoué un an après : la fin reste celle de la commande', async () => {
  await commande('pack')
  assert.equal(ligne!.current_period_end, '2027-07-15T21:59:59.000Z')
})

test('base illisible : 500, pour que Stripe réessaie au lieu de laisser deux abonnements', async () => {
  lectureEnPanne = true
  assert.equal((await commande('pack')).status, 500)
  lectureEnPanne = false; ecritureEnPanne = true
  assert.equal((await commande('pack')).status, 500)
})

test('renouvellement échoué : accès suspendu ; puis payé : accès rendu', async () => {
  ligne = { user_id: 'u', plan: 'mensuel', status: 'active', stripe_subscription_id: 's' }
  for (const [stripe, attendu] of [['past_due', 'impaye'], ['active', 'active'], ['paused', 'impaye'], ['active', 'active']]) {
    abonnements.s = abo(stripe); await envoyer('customer.subscription.updated', abo(stripe)); assert.equal(ligne!.status, attendu)
  }
})

const demander = (immediat: boolean) => resilier(new Request('http://x', { method: 'POST', body: JSON.stringify({ immediat }) }))
test('résiliation d’un abonnement déjà supprimé chez Stripe : la suppression du compte reste possible', async () => {
  ligne = { user_id: 'u', plan: 'mensuel', status: 'active', stripe_subscription_id: 's' }
  annuler = async () => { throw Object.assign(new Error('No such subscription'), { code: 'resource_missing' }) }
  assert.equal((await demander(true)).status, 200); assert.equal(ligne!.status, 'cancelled')
})
test('Stripe en panne : la résiliation échoue franchement', async () => {
  ligne = { user_id: 'u', plan: 'mensuel', status: 'active', stripe_subscription_id: 's' }
  annuler = async () => { throw new Error('réseau') }
  assert.equal((await demander(true)).status, 502); assert.equal(ligne!.status, 'active')
})

test('signature fausse : refusé, rien n’est écrit', async () => {
  assert.equal((await envoyer('checkout.session.completed', { client_reference_id: 'u', payment_status: 'paid', metadata: { plan: 'pack' }, created: 1 }, 'whsec_autre')).status, 400)
  assert.equal(ligne, null)
})
test('commande non payée : aucun accès', async () => {
  await commande('pack', { payment_status: 'unpaid' }); assert.equal(ligne, null)
})
test('« updated » en retard après « deleted » : l’accès ne se rouvre pas', async () => {
  ligne = { user_id: 'u', plan: 'mensuel', status: 'active', stripe_subscription_id: 's' }
  await envoyer('customer.subscription.deleted', abo('canceled')); assert.equal(ligne!.status, 'cancelled')
  abonnements.s = abo('canceled'); await envoyer('customer.subscription.updated', abo('active')); assert.equal(ligne!.status, 'cancelled')
  delete abonnements.s; await envoyer('customer.subscription.updated', abo('active')); assert.equal(ligne!.status, 'cancelled')
})
test('compte supprimé pendant la commande : l’abonnement est arrêté', async () => {
  compteSupprime = true; abonnements.sub1 = abo('active')
  assert.equal((await commande('mensuel', { subscription: 'sub1' })).status, 200); assert.deepEqual(annules, ['sub1'])
})

const commander = (offre: string) => session(new Request('http://x', { method: 'POST', body: JSON.stringify({ offre }) }))
test('commande : prix du serveur ; refusée avec une formule en cours, ou si la base ne répond pas', async () => {
  assert.equal((await commander('mensuel')).status, 200); assert.equal((await commander('pack')).status, 200)
  assert.deepEqual(commandes.map(c => c.line_items[0].price_data.unit_amount), [299, 1999])
  etat = { data: { acces: true, formule: { plan: 'pack' } }, error: null }; assert.equal((await commander('pack')).status, 409)
  etat = { data: { acces: true, formule: { plan: 'mensuel' } }, error: null }; assert.equal((await commander('mensuel')).status, 409); assert.equal((await commander('pack')).status, 200)
  etat = { data: null, error: { message: 'panne' } }; assert.equal((await commander('pack')).status, 500)
  assert.equal(commandes.length, 3)
})
test('une clé Stripe réelle est refusée tant que le paiement réel est fermé', () => {
  process.env.STRIPE_SECRET_KEY = 'sk_live_x'; assert.throws(() => reel.stripe(), /PAIEMENT_REEL/); delete process.env.STRIPE_SECRET_KEY
})
