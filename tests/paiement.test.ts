// Webhook, commande et résiliation, avec un faux Stripe (sauf la signature, vérifiée par la vraie bibliothèque) et une fausse base.
import { before, beforeEach, mock, test } from 'node:test'
import assert from 'node:assert/strict'
import Stripe from 'stripe'
import * as reel from '../lib/paiement-serveur'
import { centimesDe, PALIERS } from '../lib/offres'

type Ligne = Record<string, unknown> | null
let sansCle: boolean, comptes: string[], ligne: Ligne, lectureEnPanne: boolean, annules: string[], annuler: (id: string) => Promise<unknown>, abonnements: Record<string, unknown>, compteSupprime: boolean, ecritureEnPanne: boolean, etat: { data: unknown; error: unknown }, paiements: Record<string, { charge?: object; metadata?: object; litiges?: string[]; abonnement?: string }>, commandes: Record<string, any>[], maj: unknown[], expirees: string[], anonyme: boolean, alertes: string[], alertesEnPanne: boolean, payees: object[]
const vrai = new Stripe('sk_test_x')
const db = { auth: { admin: { getUserById: async (id: string) => (comptes.includes(id) ? { error: null } : { error: { code: 'user_not_found' } }) } }, rpc: async (f: string, p: { p_code: string; p_ref: string }) => { if (f !== 'noter_alerte') return etat; alertes.push(p.p_ref); if (alertesEnPanne) throw new Error('panne'); return { error: null } }, from: () => ({
  select: () => ({ eq: () => ({ maybeSingle: async () => (lectureEnPanne ? { data: null, error: { message: 'panne' } } : { data: ligne, error: null }) }) }),
  upsert: async (l: Ligne) => { if (compteSupprime || ecritureEnPanne) return { error: { code: compteSupprime ? '23503' : 'panne' } }; ligne = { ...ligne, ...l }; return { error: null } },
  update: (l: Ligne) => {
    const filtres: (() => boolean)[] = []
    const q = {
      eq: (c: string, v: unknown) => { filtres.push(() => ligne?.[c] === v); return q },
      not: (c: string, _op: string, v: string) => { filtres.push(() => !v.slice(1, -1).split(',').includes(String(ligne?.[c]))); return q },
      then: (f: (x: unknown) => unknown) => { if (ecritureEnPanne) return Promise.resolve({ error: { code: 'panne' } }).then(f); if (filtres.every(x => x())) ligne = { ...ligne, ...l }; return Promise.resolve({ error: null }).then(f) },
    }
    return q
  },
}) }
const faux = {
  paymentIntents: { retrieve: async (id: string) => ({ id, metadata: paiements[id]?.metadata ?? {}, latest_charge: { amount: 1999, amount_refunded: 0, ...paiements[id]?.charge } }) },
  disputes: { list: async ({ payment_intent }: { payment_intent: string }) => ({ data: (paiements[payment_intent]?.litiges ?? []).map(status => ({ status })) }) },
  invoicePayments: { list: async ({ payment }: { payment: { payment_intent: string } }) => { const a = paiements[payment.payment_intent]?.abonnement; return { data: a ? [{ invoice: { parent: { subscription_details: { subscription: a } } } }] : [] } } },
  webhooks: vrai.webhooks,
  checkout: { sessions: { list: async (q: { status: string }) => ({ data: q.status === 'complete' ? payees : [{ id: 'cs_moi', client_reference_id: 'u' }, { id: 'cs_autre', client_reference_id: 'v' }] }), expire: async (id: string) => { expirees.push(id) }, create: async (c: typeof commandes[0]) => { commandes.push(c); return { url: 'https://stripe' } } } },
  subscriptions: { retrieve: async (id: string) => { if (!abonnements[id]) throw Object.assign(new Error('No such subscription'), { code: 'resource_missing' }); return abonnements[id] }, cancel: (id: string) => annuler(id), update: async (...a: unknown[]) => { maj.push(a); return abo('active') } },
}
mock.module('../lib/paiement-serveur.ts', { namedExports: { ...reel, stripe: () => (sansCle ? null : faux), admin: () => db } })
mock.module('../lib/chat-server.ts', { namedExports: { utilisateur: async () => ({ refus: null, user: { id: 'u', email: 'e@exemple.fr', is_anonymous: anonyme }, supabase: db }) } })
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test'
type Route = (r: Request) => Promise<Response>
let webhook: Route, resilier: Route, session: Route, reprendre: Route
before(async () => { webhook = (await import('../app/api/paiement/webhook/route')).POST; resilier = (await import('../app/api/paiement/resilier/route')).POST; session = (await import('../app/api/paiement/session/route')).POST; reprendre = (await import('../app/api/paiement/reprendre/route')).POST })

const abo = (status: string, plus = {}) => ({ id: 's', status, items: { data: [{ current_period_end: 1_800_000_000 }] }, ...plus })
const envoyer = (type: string, object: object, secret = 'whsec_test') => {
  const body = JSON.stringify({ type, created: 'created' in object ? object.created : 0, data: { object } })
  return webhook(new Request('http://x', { method: 'POST', body, headers: { 'stripe-signature': vrai.webhooks.generateTestHeaderString({ payload: body, secret }) } }))
}
const commande = (plan: string, plus = {}) => envoyer('checkout.session.completed', { client_reference_id: 'u', payment_status: 'paid', metadata: { plan }, created: Date.UTC(2026, 11, 1) / 1000, customer: 'c', ...plus })

beforeEach(() => { payees = []; alertes = []; alertesEnPanne = false; ligne = null; comptes = ['u']; sansCle = false; lectureEnPanne = false; annules = []; paiements = {}; abonnements = {}; compteSupprime = ecritureEnPanne = false; commandes = []; maj = []; expirees = []; anonyme = false; etat = { data: { acces: false }, error: null }; annuler = async id => { annules.push(id) }; mock.method(console, 'error', () => {}) })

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

test('page de paiement ouverte le 15 juillet au soir, payée après minuit : une année d’accès, pas un pack déjà fini', async () => {
  const corps = JSON.stringify({ type: 'checkout.session.completed', created: Date.UTC(2027, 6, 15, 22, 10) / 1000, data: { object: { client_reference_id: 'u', payment_status: 'paid', metadata: { plan: 'pack' }, created: Date.UTC(2027, 6, 15, 21, 30) / 1000 } } })
  await webhook(new Request('http://x', { method: 'POST', body: corps, headers: { 'stripe-signature': vrai.webhooks.generateTestHeaderString({ payload: corps, secret: 'whsec_test' }) } }))
  assert.equal(ligne!.current_period_end, '2028-07-15T21:59:59.000Z')
})
test('paiement en double : une alerte est gardée ; si elle ne peut pas l’être, le paiement est traité quand même', async () => {
  for (alertesEnPanne of [false, true]) {
    alertes = []; ligne = { user_id: 'u', plan: 'pack', status: 'active', stripe_payment_intent: 'p1', stripe_subscription_id: null, current_period_end: '2099-07-15T00:00:00Z' }
    const r = await commande('pack', { id: 'cs_2', payment_intent: 'p2' })
    assert.equal(await r.text(), 'pack conservé'); assert.deepEqual(alertes, ['cs_2'])
  }
})

test('base illisible : 500, pour que Stripe réessaie au lieu de laisser deux abonnements', async () => {
  lectureEnPanne = true
  assert.equal((await commande('pack')).status, 500)
  lectureEnPanne = false; ecritureEnPanne = true
  assert.equal((await commande('pack')).status, 500)
})

test('renouvellement échoué : accès suspendu ; puis payé : accès rendu', async () => {
  ligne = { user_id: 'u', plan: 'mensuel', status: 'active', stripe_subscription_id: 's' }
  for (const [stripe, attendu] of [['past_due', 'impaye'], ['active', 'active'], ['paused', 'impaye'], ['unpaid', 'impaye'], ['active', 'active']]) {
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

const commander = (offre: 'mensuel' | 'pack') => session(new Request('http://x', { method: 'POST', body: JSON.stringify({ offre, centimes: centimesDe(offre) }) }))
test('commande : prix du serveur ; refusée avec une formule en cours, ou si la base ne répond pas', async () => {
  assert.equal((await commander('mensuel')).status, 200); assert.equal((await commander('pack')).status, 200)
  assert.deepEqual(commandes.map(c => c.line_items[0].price_data.unit_amount), [499, centimesDe('pack')])
  etat = { data: { acces: true, formule: { plan: 'pack' } }, error: null }; assert.equal((await commander('pack')).status, 409)
  etat = { data: { acces: true, formule: { plan: 'mensuel' } }, error: null }; assert.equal((await commander('mensuel')).status, 409); assert.equal((await commander('pack')).status, 200)
  etat = { data: null, error: { message: 'panne' } }; assert.equal((await commander('pack')).status, 500)
  assert.equal(commandes.length, 3)
})
test('payé, mais pas encore dans la base : une nouvelle commande est refusée ; ancienne commande connue, impayée ou d’un autre : non', async () => {
  const refus = async () => { const r = await commander('pack'); return r.status === 409 && (await r.text()) === 'en_attente' }
  const moi = { client_reference_id: 'u', payment_status: 'paid' }
  payees = [{ ...moi, payment_intent: 'pi_2' }]; assert.equal(await refus(), true)
  ligne = { ...MENSUEL, status: 'impaye' }; payees = [{ ...moi, subscription: 's2' }]; assert.equal(await refus(), true)
  ligne = { ...MENSUEL, stripe_subscription_id: 's2' }; assert.equal(await refus(), false)
  ligne = { ...PACK, status: 'rembourse' }; payees = [{ ...moi, payment_intent: { id: 'pi_pack' } }, { ...moi, subscription: 'ancien' }]; assert.equal(await refus(), false)
  ligne = null; payees = [{ ...moi, client_reference_id: 'v', payment_intent: 'x' }, { ...moi, payment_status: 'unpaid', subscription: 'x' }]; assert.equal(await refus(), false)
  lectureEnPanne = true; assert.equal((await commander('pack')).status, 502)
})
test('paliers de prix : bascule à minuit heure de Paris ; un prix affiché périmé ne débite rien', async () => {
  const pack = (iso: string) => centimesDe('pack', new Date(iso))
  assert.equal(centimesDe('mensuel', new Date('2027-03-01T12:00:00Z')), 499)
  assert.equal(pack('2026-12-27T12:00:00Z'), 2499)
  assert.equal(pack('2027-01-31T22:59:59Z'), 2499); assert.equal(pack('2027-01-31T23:00:00Z'), 1999) // 1er février 0 h, Paris (UTC+1)
  assert.equal(pack('2027-03-31T21:59:59Z'), 1999); assert.equal(pack('2027-03-31T22:00:00Z'), 1499) // 1er avril 0 h, Paris (UTC+2)
  assert.equal(pack('2027-07-15T21:59:59Z'), 1499); assert.equal(pack('2027-07-15T22:00:00Z'), 2499) // le pack de l'année suivante
  assert.equal(PALIERS.pack[0].du, '07-16'); assert.equal(PALIERS.mensuel[0].du, '07-16')
  const avec = (centimes: number) => session(new Request('http://x', { method: 'POST', body: JSON.stringify({ offre: 'pack', centimes }) }))
  const n = commandes.length, perime = await avec(centimesDe('pack') + 500)
  assert.equal(perime.status, 409); assert.equal(await perime.text(), 'prix'); assert.equal(commandes.length, n)
  assert.equal((await session(new Request('http://x', { method: 'POST', body: JSON.stringify({ offre: 'pack' }) }))).status, 409) // page ouverte avant que le prix soit envoyé
  assert.equal((await avec(centimesDe('pack'))).status, 200); assert.equal(commandes.length, n + 1)
})
test('la clé Stripe doit correspondre au mode annoncé : réelle refusée en mode test, de test refusée en vente réelle', () => {
  process.env.STRIPE_SECRET_KEY = 'sk_live_x'; assert.throws(() => reel.stripe(), /PAIEMENT_REEL/); delete process.env.STRIPE_SECRET_KEY
  assert.match(reel.refusDeCle('sk_live_x', false)!, /réelle refusée/); assert.match(reel.refusDeCle('rk_live_x', false)!, /réelle refusée/)
  assert.match(reel.refusDeCle('sk_test_x', true)!, /de test refusée/)
  assert.equal(reel.refusDeCle('sk_test_x', false), null); assert.equal(reel.refusDeCle('sk_live_x', true), null); assert.equal(reel.refusDeCle('rk_live_x', true), null)
})

const PACK = { user_id: 'u', plan: 'pack', status: 'active', stripe_subscription_id: null, stripe_payment_intent: 'pi_pack' }
const MENSUEL = { user_id: 'u', plan: 'mensuel', status: 'active', stripe_subscription_id: 's', stripe_payment_intent: null }
const evenement = (type: string, payment_intent: string | null) => envoyer(type, { payment_intent })

test('pack remboursé, en entier ou en partie : accès fermé, et une commande rejouée ne le rouvre pas', async () => {
  for (const amount_refunded of [1999, 1200]) {
    ligne = { ...PACK }; paiements.pi_pack = { charge: { amount_refunded } }
    assert.equal((await evenement('charge.refunded', 'pi_pack')).status, 200); assert.equal(ligne!.status, 'rembourse')
    await commande('pack', { payment_intent: 'pi_pack' }); assert.equal(ligne!.status, 'rembourse')
  }
})
test('remboursement partiel marqué « garder_acces » : accès gardé ; total : fermé quand même', async () => {
  ligne = { ...PACK }; paiements.pi_pack = { charge: { amount_refunded: 500 }, metadata: { garder_acces: '1' } }
  await evenement('charge.refunded', 'pi_pack'); assert.equal(ligne!.status, 'active')
  paiements.pi_pack.charge = { amount_refunded: 1999 }
  await evenement('charge.refunded', 'pi_pack'); assert.equal(ligne!.status, 'rembourse')
})
test('pack contesté : suspendu ; gagné : rendu ; perdu : fermé ; simple demande de renseignements : rien', async () => {
  ligne = { ...PACK }
  for (const [litige, attendu] of [['warning_needs_response', 'active'], ['needs_response', 'litige'], ['under_review', 'litige'], ['won', 'active'], ['etat_inconnu', 'litige'], ['lost', 'rembourse'], ['won', 'rembourse']]) {
    paiements.pi_pack = { litiges: [litige] }
    await evenement('charge.dispute.updated', 'pi_pack'); assert.equal(ligne!.status, attendu, litige)
  }
})
test('contestation arrivée avant la commande : le pack ne s’ouvre pas', async () => {
  paiements.pi_pack = { litiges: ['needs_response'] }
  await evenement('charge.dispute.created', 'pi_pack'); assert.equal(ligne, null)
  await commande('pack', { payment_intent: 'pi_pack' }); assert.equal(ligne!.status, 'litige')
})
test('abonnement remboursé ou contesté : accès fermé, plus aucun prélèvement, même après les événements de Stripe qui suivent', async () => {
  for (const [p, attendu] of [[{ charge: { amount_refunded: 299 } }, 'rembourse'], [{ litiges: ['needs_response'] }, 'litige']] as const) {
    ligne = { ...MENSUEL }; annules = []; paiements.pi_mois = { ...p, litiges: [...('litiges' in p ? p.litiges : [])], abonnement: 's' }
    await evenement('charge.refunded', 'pi_mois'); assert.equal(ligne!.status, attendu); assert.deepEqual(annules, ['s'])
    abonnements.s = abo('active'); await envoyer('customer.subscription.updated', abo('active')); assert.equal(ligne!.status, attendu)
    await envoyer('customer.subscription.deleted', abo('canceled')); assert.equal(ligne!.status, attendu)
  }
  paiements.pi_mois = { litiges: ['won'], abonnement: 's' }
  await evenement('charge.dispute.closed', 'pi_mois'); assert.equal(ligne!.status, 'cancelled') // arrêté à l'ouverture du litige : ne reprend pas
})
test('rembourser un ancien achat ne ferme pas la formule prise depuis', async () => {
  ligne = { ...PACK }; paiements.pi_mois = { charge: { amount_refunded: 299 }, abonnement: 'ancien' }; paiements.pi_vieux = { charge: { amount_refunded: 1999 } }
  await evenement('charge.refunded', 'pi_mois'); await evenement('charge.refunded', 'pi_vieux'); await evenement('charge.refunded', null)
  await commande('pack', { payment_intent: 'pi_vieux' })
  assert.deepEqual(ligne, PACK)
})
test('remboursement, base ou Stripe en panne : 500, Stripe réessaie', async () => {
  ligne = { ...MENSUEL }; paiements.pi_mois = { charge: { amount_refunded: 299 }, abonnement: 's' }
  ecritureEnPanne = true; assert.equal((await evenement('charge.refunded', 'pi_mois')).status, 500); ecritureEnPanne = false
  annuler = async () => { throw new Error('réseau') }; assert.equal((await evenement('charge.refunded', 'pi_mois')).status, 500)
})
test('résilier pendant un impayé ou un litige ne rouvre pas l’accès', async () => {
  for (const status of ['impaye', 'litige']) { ligne = { ...MENSUEL, status }; await demander(false); assert.equal(ligne!.status, status) }
})

const packEnCours = () => ({ user_id: 'u', plan: 'pack', status: 'active', current_period_end: '2999-07-15T21:59:59Z', stripe_subscription_id: null, stripe_payment_intent: 'pi1' })
test('mensuel encore actif reçu alors qu’un pack est en cours : le pack reste, l’abonnement est arrêté', async () => {
  ligne = packEnCours(); abonnements.sub1 = abo('active')
  assert.equal((await commande('mensuel', { subscription: 'sub1' })).status, 200)
  assert.equal(ligne!.plan, 'pack'); assert.deepEqual(annules, ['sub1'])
})
test('pack payé deux fois : le premier reste lié à son paiement', async () => {
  ligne = packEnCours()
  await commande('pack', { payment_intent: 'pi2' }); assert.equal(ligne!.stripe_payment_intent, 'pi1')
})
test('pack expiré : une nouvelle commande le remplace', async () => {
  ligne = { ...packEnCours(), current_period_end: '2020-07-15T21:59:59Z' }
  await commande('pack', { payment_intent: 'pi2' }); assert.equal(ligne!.stripe_payment_intent, 'pi2')
})
test('renouvellement d’un compte effacé : l’abonnement est arrêté ; d’un compte vivant : non', async () => {
  abonnements.s = abo('active', { metadata: { user_id: 'u' } })
  await envoyer('customer.subscription.updated', abonnements.s as object); assert.deepEqual(annules, [])
  comptes = []
  await envoyer('customer.subscription.updated', abonnements.s as object); assert.deepEqual(annules, ['s'])
})
test('clé Stripe absente : un abonné ne peut pas supprimer son compte en laissant courir l’abonnement', async () => {
  sansCle = true
  ligne = { user_id: 'u', plan: 'mensuel', status: 'active', stripe_subscription_id: 's' }
  assert.equal((await demander(true)).status, 503)
  ligne = null; assert.deepEqual(await (await demander(true)).json(), { simule: true })
})
test('résiliation croisée avec le passage au pack : le pack n’est pas fermé', async () => {
  ligne = { user_id: 'u', plan: 'mensuel', status: 'active', stripe_subscription_id: 's' }
  annuler = async () => { ligne = packEnCours() }
  await demander(true); assert.equal(ligne!.status, 'active')
})

test('abonnement que la base ne connaît pas, une heure après : arrêté ; tout juste commandé, ou sans aucune formule en base : non', async () => {
  const ancien = 1_000_000, recent = Date.now() / 1000 - 600, sub = (created: number) => abo('active', { created, metadata: { user_id: 'u' } })
  for (const [l, created, attendu] of [[{ user_id: 'u', stripe_subscription_id: 'autre' }, recent, []], [null, ancien, []], [{ user_id: 'u', stripe_subscription_id: 's' }, ancien, []], [{ user_id: 'u', stripe_subscription_id: 'autre' }, ancien, ['s']]] as const) {
    ligne = l as Ligne; abonnements.s = sub(created); await envoyer('customer.subscription.updated', sub(created)); assert.deepEqual(annules, attendu)
  }
})
test('ce qui est envoyé à Stripe : résiliation à l’échéance, reprise, commande liée à l’élève, autre page de paiement fermée', async () => {
  ligne = { user_id: 'u', plan: 'mensuel', status: 'active', stripe_subscription_id: 's' }
  await demander(false); assert.deepEqual(maj, [['s', { cancel_at_period_end: true }]]); assert.equal(ligne!.status, 'cancelling')
  await reprendre(new Request('http://x')); assert.deepEqual(maj[1], ['s', { cancel_at_period_end: false }]); assert.equal(ligne!.status, 'active')
  const acheter = () => session(new Request('http://x', { method: 'POST', body: JSON.stringify({ offre: 'mensuel', centimes: centimesDe('mensuel') }) }))
  assert.equal((await acheter()).status, 200); assert.deepEqual(expirees, ['cs_moi'])
  assert.equal(commandes[0].payment_intent_data, undefined); await commander('pack'); assert.deepEqual(commandes.pop()!.payment_intent_data, { receipt_email: 'e@exemple.fr' }) // reçu par email
  sansCle = true; assert.equal(await (await acheter()).text(), 'ferme'); sansCle = false
  assert.equal(commandes[0].client_reference_id, 'u'); assert.deepEqual(commandes[0].metadata, { user_id: 'u', plan: 'mensuel' }); assert.deepEqual(commandes[0].subscription_data.metadata, commandes[0].metadata); assert.equal(commandes[0].mode, 'subscription'); assert.ok(Math.abs(commandes[0].expires_at - Date.now() / 1000 - 3600) < 5)
  anonyme = true; assert.equal((await acheter()).status, 403); anonyme = false
  etat = { data: { acces: false, invite: true }, error: null }; assert.equal((await acheter()).status, 403)
  etat = { data: { acces: false, jour: 5e6, mois: 5e6 }, error: null }; assert.equal((await acheter()).status, 503); assert.equal(commandes.length, 1)
})
