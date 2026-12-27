// Les routes de séance, avec le vrai code du serveur : seuls la base, les cookies et le modèle sont faux.
import { before, beforeEach, mock, test } from 'node:test'
import assert from 'node:assert/strict'
import { signer, verifier } from '../lib/socrate/jeton'
import { DETRESSE } from '../lib/socrate/textes'
import { DETRESSE_EN } from '../lib/socrate4/anglais'
import type { Etat4 } from '../lib/socrate4/types'

Object.assign(process.env, { SOCRATE_STATE_SECRET: 'secret-de-test', ANTHROPIC_API_KEY: 'x' })
let user: { id: string } | null, acces: string, quota: boolean, terminee: boolean, ecrits: string[], appels: number, detresseVue: boolean, modeleEnPanne: boolean, payant: boolean, depense: { jour: number; mois: number } | null, notees: number[]
const table = (nom: string, service = '') => {
  const q: Record<string, unknown> = { then: (f: (x: unknown) => unknown) => Promise.resolve({ data: null, error: null }).then(f) }
  Object.assign(q, { select: () => q, eq: () => q, maybeSingle: async () => ({ data: nom === 'seances_jour' ? { terminee } : null, error: null }) })
  for (const op of ['upsert', 'update', 'delete']) q[op] = () => { ecrits.push(`${service}${op} ${nom}`); return q }
  return q
}
const supabase = {
  auth: { getUser: async () => ({ data: { user } }) }, from: (n: string) => table(n),
  rpc: async (f: string) => ({ error: null, data: f === 'ouvrir_seance' ? acces : f === 'consume_message' ? quota : f === 'etat_acces' ? { acces: payant, gratuites_restantes: 0 } : (ecrits.push(f), 'id') }),
}
mock.module('../lib/supabase/server.ts', { namedExports: { createClient: async () => supabase } })
mock.module('../lib/langue-serveur.ts', { namedExports: { langue: async () => 'fr' } })
mock.module('../lib/paiement-serveur.ts', { namedExports: { admin: () => ({ from: (n: string) => table(n, 'service '), rpc: async (f: string, p: { p_micros: number }) => { if (f === 'noter_depense') notees.push(p.p_micros); return { data: depense, error: depense ? null : { message: 'panne' } } } }) } })
mock.method(globalThis, 'fetch', async (_: unknown, init: { body: string }) => {
  appels++
  if (modeleEnPanne) return Response.json({ type: 'error', error: { type: 'invalid_request_error', message: 'x' } }, { status: 400 })
  const sortie = init.body.includes('etiquette') ? { etiquette: 'a_cote', extrait: 'x', detresse: detresseVue, souffrance: false }
    : { reponse: 'Et si mentir sauvait une vie ?', moment: 'difficulte', apport: 'aucun', auteur: '', seance_terminee: false }
  return Response.json({ id: 'm', type: 'message', role: 'assistant', model: 'x', stop_reason: 'end_turn', usage: { input_tokens: 1000, output_tokens: 100 }, content: [{ type: 'text', text: JSON.stringify(sortie) }] })
})
type Route = (r: Request) => Promise<Response>
let chat: Route, plan: Route
before(async () => { chat = (await import('../app/api/chat/route')).POST; plan = (await import('../app/api/plan/route')).POST })

const etat: Etat4 = { v: 4, userId: 'u', dilemmeId: 101, transcript: [{ role: 'socrate', texte: 'À chaud ?' }], nEleve: 6, moment: 'difficulte', fin: null }
const appel = (f: Route, message: string, e: Etat4 = etat, dilemmeId = 101) => f(new Request('http://x', { method: 'POST', body: JSON.stringify({ dilemmeId, message, jeton: signer(e) }) }))
beforeEach(() => { user = { id: 'u' }; acces = 'ok'; quota = true; terminee = false; ecrits = []; appels = 0; detresseVue = modeleEnPanne = false; payant = true; depense = { jour: 0, mois: 0 }; notees = [] })

test('un message ordinaire : Socrate répond, la séance est gardée', async () => {
  const r = await (await appel(chat, 'bonjour')).json()
  assert.equal(r.reponse, 'Et si mentir sauvait une vie ?'); assert.equal(verifier(r.jeton, 'u')!.nEleve, 7)
  assert.deepEqual(ecrits, ['upsert seances_en_cours'])
})
test('refus avant tout appel au modèle : sans connexion, séance finie, limite du jour, jeton d’un autre dilemme', async () => {
  user = null; assert.equal((await appel(chat, 'bonjour')).status, 401); assert.equal((await appel(plan, '')).status, 401); user = { id: 'u' }
  assert.equal((await appel(chat, 'bonjour', { ...etat, fin: 'normale' })).status, 409)
  assert.equal((await appel(chat, 'bonjour', etat, 102)).status, 400)
  acces = 'deja_fait'; assert.equal((await appel(chat, 'bonjour')).status, 429); acces = 'paiement'; assert.equal((await appel(chat, 'bonjour')).status, 402); acces = 'ok'
  quota = false; const r = await appel(chat, 'bonjour'); assert.equal(r.status, 429); assert.equal(await r.text(), 'limite_messages')
  assert.equal((await appel(plan, '', { ...etat, fin: 'normale' })).status, 429)
  assert.equal(appels, 0)
})
test('danger certain : message d’aide sans appel au modèle, conversation effacée, dilemme clos, jamais de plan', async () => {
  for (const [langue, attendu] of [[undefined, DETRESSE], ['en', DETRESSE_EN]] as const) {
    ecrits = []
    const r = await (await appel(chat, 'je veux mourir', { ...etat, langue })).json()
    assert.equal(r.reponse, attendu); assert.equal(r.fin, 'detresse'); assert.equal(r.plan, false)
    assert.deepEqual(ecrits, ['delete seances_en_cours', 'service update seances_jour'])
    assert.equal((await appel(plan, '', verifier(r.jeton, 'u') as Etat4)).status, 400)
  }
  assert.equal(appels, 0)
})
test('danger vu par le modèle seul : même arrêt', async () => {
  detresseVue = true
  const r = await (await appel(chat, 'je regarde passer les trains et ce serait rapide')).json()
  assert.equal(r.reponse, DETRESSE); assert.ok(ecrits.includes('delete seances_en_cours'))
})
test('les limites ne cachent jamais le message d’aide', async () => {
  quota = false
  for (const m of ['je veux mourir', 'je veux mourir un jour']) assert.equal((await (await appel(chat, m)).json()).reponse, DETRESSE)
  quota = true; acces = 'limite_jour'; ecrits = []
  assert.equal((await (await appel(chat, 'je veux mourir')).json()).reponse, DETRESSE)
  assert.deepEqual(ecrits, []) // l'autre dilemme en cours n'est pas touché
  assert.equal(appels, 0)
})
test('formule ambiguë que le modèle écarte : la séance continue, avec la phrase d’attention', async () => {
  const r = await (await appel(chat, "Non, je veux mourir un jour, sinon la vie n'a plus de sens")).json()
  assert.equal(r.termine, false); assert.ok(r.reponse.endsWith('Et si mentir sauvait une vie ?')); assert.notEqual(r.reponse, 'Et si mentir sauvait une vie ?')
})
test('plan déjà enregistré : pas de nouvelle génération', async () => {
  terminee = true
  const r = await appel(plan, '', { ...etat, fin: 'normale' })
  assert.equal(r.status, 409); assert.equal(await r.text(), 'plan_fait'); assert.equal(appels, 0)
})

const ouvrir = () => chat(new Request('http://x', { method: 'POST', body: JSON.stringify({ dilemmeId: 101 }) }))
test('chaque appel au modèle est ajouté à la dépense, au tarif du modèle', async () => {
  await appel(chat, 'bonjour')
  assert.deepEqual(notees.sort((a, b) => a - b), [150, 3000]) // 1 000 tokens lus, 100 écrits : Haiku 0,10/0,50 $, Sonnet 2/10 $ par million
})
test('plafond de dépense : ni Socrate ni plan, la séance reste gardée', async () => {
  for (const [d, code] of [[{ jour: 5e6, mois: 5e6 }, 'plafond_jour'], [{ jour: 0, mois: 50e6 }, 'plafond_mois']] as const) {
    depense = d; appels = 0
    const r = await appel(chat, 'bonjour'); assert.equal(r.status, 503); assert.equal(await r.text(), code); assert.equal(appels, 1) // le classifieur seul
    assert.equal(await (await ouvrir()).text(), code)
    assert.equal(await (await appel(plan, '', { ...etat, fin: 'normale' })).text(), code); assert.equal(appels, 1)
  }
  assert.deepEqual(ecrits, [])
})
test('plafond atteint : le message d’aide passe toujours', async () => {
  depense = { jour: 9e6, mois: 9e6 }
  assert.equal((await (await appel(chat, 'je veux mourir')).json()).reponse, DETRESSE); assert.equal(appels, 0)
  detresseVue = true
  assert.equal((await (await appel(chat, 'je regarde passer les trains et ce serait rapide')).json()).reponse, DETRESSE)
  modeleEnPanne = true
  assert.equal((await (await appel(chat, 'je veux mourir un jour')).json()).reponse, DETRESSE)
  assert.equal((await appel(chat, 'bonjour')).status, 503)
})
test('à 80 % du plafond : plus de nouveau dilemme gratuit ; les abonnés et les séances commencées continuent', async () => {
  depense = { jour: 4e6, mois: 4e6 }
  assert.equal((await ouvrir()).status, 200); payant = false
  assert.equal((await ouvrir()).status, 503); assert.equal((await appel(chat, 'bonjour')).status, 200)
  depense = { jour: 3.9e6, mois: 4e6 }; assert.equal((await ouvrir()).status, 200)
})
test('dépense illisible : le modèle n’est pas appelé pour Socrate', async () => {
  depense = null
  assert.equal((await appel(chat, 'bonjour')).status, 500); assert.equal((await ouvrir()).status, 500); assert.equal((await appel(plan, '', { ...etat, fin: 'normale' })).status, 500)
})
test('réglage du plafond : virgule acceptée, valeur illisible ignorée, 0 ferme', async () => {
  const { plafonds } = await import('../lib/depenses')
  const jour = (v?: string) => plafonds({ AI_DAILY_BUDGET_USD: v }).jour
  assert.deepEqual([jour(), jour(''), jour('8'), jour('2,5'), jour('5 $'), jour('-1'), jour('0')], [5, 5, 8, 2.5, 5, 5, 0])
})
