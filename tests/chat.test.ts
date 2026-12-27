// Règles d'accès des routes de séance, avec une fausse base et un faux moteur.
import { before, beforeEach, mock, test } from 'node:test'
import assert from 'node:assert/strict'
import { signer } from '../lib/socrate/jeton'

process.env.SOCRATE_STATE_SECRET = 'secret-de-test'
let acces: string, tours: number, plans: number, planFait: boolean
mock.module('../lib/chat-server.ts', { namedExports: {
  MAX_CHARS: 2000, lireCorps: (r: Request) => r.json(), trouverDilemme: (id: number) => ({ id, notion: 'n', texte: 't' }),
  utilisateur: async () => ({ user: { id: 'u' }, supabase: { rpc: async () => ({ error: null }) } }),
  verifierAcces: async () => (acces === 'ok' ? null : new Response(acces, { status: 429 })), consommer: async () => null,
  planDejaFait: async () => planFait, garderSeance: async () => {}, oublierSeance: async () => {}, clorePourArret: async () => {}, seanceGardee: async () => null,
} })
mock.module('../lib/seance-serveur.ts', { namedExports: {
  jouerTour: async (etat: object) => { tours++; return { etat, reponse: 'r', termine: false, fin: null, plan: false } }, planDe: async () => { plans++; return {} },
  planAttendu: () => true, dilemmeDe: (_: unknown, d: unknown) => d, enAnglais: () => false, messagesDe: () => [], ouvrirSeance: () => ({}),
} })
mock.module('../lib/langue-serveur.ts', { namedExports: { langue: async () => 'fr' } })
type Route = (r: Request) => Promise<Response>
let chat: Route, plan: Route
before(async () => { chat = (await import('../app/api/chat/route')).POST; plan = (await import('../app/api/plan/route')).POST })

const etat = { v: 4 as const, userId: 'u', dilemmeId: 101, transcript: [], nEleve: 6, moment: 'difficulte' as const, fin: null }
const appel = (f: Route, e: object) => f(new Request('http://x', { method: 'POST', body: JSON.stringify({ dilemmeId: 101, message: 'bonjour', jeton: signer(e as typeof etat) }) }))
beforeEach(() => { acces = 'ok'; tours = plans = 0; planFait = false })

test('séance en cours : le message passe', async () => { assert.equal((await appel(chat, etat)).status, 200); assert.equal(tours, 1) })
test('jeton d’une séance déjà terminée, rejoué au milieu : refusé avant tout appel au modèle', async () => {
  acces = 'deja_fait'
  assert.equal((await appel(chat, etat)).status, 429); assert.equal(tours, 0)
})
test('plan déjà enregistré : pas de nouvelle génération', async () => {
  planFait = true
  const r = await appel(plan, { ...etat, fin: 'normale' })
  assert.equal(r.status, 409); assert.equal(await r.text(), 'plan_fait'); assert.equal(plans, 0)
})
