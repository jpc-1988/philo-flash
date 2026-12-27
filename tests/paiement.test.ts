// Webhook et résiliation, avec un faux Stripe et une fausse base : seule la logique des routes est testée.
import { before, beforeEach, mock, test } from 'node:test'
import assert from 'node:assert/strict'
import * as reel from '../lib/paiement-serveur'

type Ligne = Record<string, unknown> | null
let ligne: Ligne, lectureEnPanne: boolean, annules: string[], annuler: (id: string) => Promise<unknown>, abonnements: Record<string, unknown>
const db = { from: () => ({
  select: () => ({ eq: () => ({ maybeSingle: async () => (lectureEnPanne ? { data: null, error: { message: 'panne' } } : { data: ligne, error: null }) }) }),
  upsert: async (l: Ligne) => { ligne = { ...ligne, ...l }; return { error: null } },
  update: (l: Ligne) => ({ eq: async (c: string, v: unknown) => { if (ligne?.[c] === v) ligne = { ...ligne, ...l }; return { error: null } } }),
}) }
const faux = {
  webhooks: { constructEvent: (corps: string) => JSON.parse(corps) },
  subscriptions: { retrieve: async (id: string) => abonnements[id], cancel: (id: string) => annuler(id), update: async () => ({}) },
}
mock.module('../lib/paiement-serveur.ts', { namedExports: { ...reel, stripe: () => faux, admin: () => db } })
mock.module('../lib/chat-server.ts', { namedExports: { utilisateur: async () => ({ user: { id: 'u' }, supabase: db }) } })
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test'
type Route = (r: Request) => Promise<Response>
let webhook: Route, resilier: Route
before(async () => { webhook = (await import('../app/api/paiement/webhook/route')).POST; resilier = (await import('../app/api/paiement/resilier/route')).POST })

const abo = (status: string, plus = {}) => ({ id: 's', status, items: { data: [{ current_period_end: 1_800_000_000 }] }, ...plus })
const envoyer = (type: string, object: object) => webhook(new Request('http://x', { method: 'POST', body: JSON.stringify({ type, data: { object } }) }))
const commande = (plan: string, plus = {}) => envoyer('checkout.session.completed', { client_reference_id: 'u', payment_status: 'paid', metadata: { plan }, created: Date.UTC(2026, 11, 1) / 1000, customer: 'c', ...plus })

beforeEach(() => { ligne = null; lectureEnPanne = false; annules = []; abonnements = {}; annuler = async id => { annules.push(id) }; mock.method(console, 'error', () => {}) })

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
})

test('renouvellement échoué : accès suspendu ; puis payé : accès rendu', async () => {
  ligne = { user_id: 'u', plan: 'mensuel', status: 'active', stripe_subscription_id: 's' }
  await envoyer('customer.subscription.updated', abo('past_due')); assert.equal(ligne!.status, 'impaye')
  await envoyer('customer.subscription.updated', abo('active')); assert.equal(ligne!.status, 'active')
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
