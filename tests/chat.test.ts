// Les routes de séance, avec le vrai code du serveur : seuls la base, les cookies et le modèle sont faux.
import { before, beforeEach, mock, test } from 'node:test'
import assert from 'node:assert/strict'
import { signer, verifier } from '../lib/socrate/jeton'
import { DETRESSE } from '../lib/socrate/textes'
import { DETRESSE_EN } from '../lib/socrate4/anglais'
import type { Etat4 } from '../lib/socrate4/types'

Object.assign(process.env, { SOCRATE_STATE_SECRET: 'secret-de-test', ANTHROPIC_API_KEY: 'x' })
let user: { id: string } | null, acces: string, quota: boolean, terminee: boolean, ecrits: string[], appels: number, detresseVue: boolean
const table = (nom: string, service = '') => {
  const q: Record<string, unknown> = { then: (f: (x: unknown) => unknown) => Promise.resolve({ data: null, error: null }).then(f) }
  Object.assign(q, { select: () => q, eq: () => q, maybeSingle: async () => ({ data: nom === 'seances_jour' ? { terminee } : null, error: null }) })
  for (const op of ['upsert', 'update', 'delete']) q[op] = () => { ecrits.push(`${service}${op} ${nom}`); return q }
  return q
}
const supabase = {
  auth: { getUser: async () => ({ data: { user } }) }, from: (n: string) => table(n),
  rpc: async (f: string) => ({ error: null, data: f === 'ouvrir_seance' ? acces : f === 'consume_message' ? quota : f === 'etat_acces' ? { acces: true, gratuites_restantes: 0 } : (ecrits.push(f), 'id') }),
}
mock.module('../lib/supabase/server.ts', { namedExports: { createClient: async () => supabase } })
mock.module('../lib/langue-serveur.ts', { namedExports: { langue: async () => 'fr' } })
mock.module('../lib/paiement-serveur.ts', { namedExports: { admin: () => ({ from: (n: string) => table(n, 'service ') }) } })
mock.method(globalThis, 'fetch', async (_: unknown, init: { body: string }) => {
  appels++
  const sortie = init.body.includes('etiquette') ? { etiquette: 'a_cote', extrait: 'x', detresse: detresseVue, souffrance: false }
    : { reponse: 'Et si mentir sauvait une vie ?', moment: 'difficulte', apport: 'aucun', auteur: '', seance_terminee: false }
  return Response.json({ id: 'm', type: 'message', role: 'assistant', model: 'x', stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: 'text', text: JSON.stringify(sortie) }] })
})
type Route = (r: Request) => Promise<Response>
let chat: Route, plan: Route
before(async () => { chat = (await import('../app/api/chat/route')).POST; plan = (await import('../app/api/plan/route')).POST })

const etat: Etat4 = { v: 4, userId: 'u', dilemmeId: 101, transcript: [{ role: 'socrate', texte: 'À chaud ?' }], nEleve: 6, moment: 'difficulte', fin: null }
const appel = (f: Route, message: string, e: Etat4 = etat, dilemmeId = 101) => f(new Request('http://x', { method: 'POST', body: JSON.stringify({ dilemmeId, message, jeton: signer(e) }) }))
beforeEach(() => { user = { id: 'u' }; acces = 'ok'; quota = true; terminee = false; ecrits = []; appels = 0; detresseVue = false })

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
