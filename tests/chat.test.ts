// Les routes de séance, avec le vrai code du serveur : seuls la base, les cookies et le modèle sont faux.
import { before, beforeEach, mock, test } from 'node:test'
import assert from 'node:assert/strict'
import { signer, verifier } from '../lib/socrate/jeton'
import { DETRESSE } from '../lib/socrate/textes'
import { DETRESSE_EN } from '../lib/socrate4/anglais'
import type { Etat4 } from '../lib/socrate4/types'

Object.assign(process.env, { SOCRATE_STATE_SECRET: 'secret-de-test', ANTHROPIC_API_KEY: 'x' })
let erreurAuth: { name: string } | null = null, user: { id: string } | null, acces: string, quota: boolean, quotaAide: boolean, rpcs: [string, Record<string, unknown>][], garde: Record<string, unknown> | null, panneEcriture: boolean, panneLecture: boolean, terminee: boolean, ecrits: string[], appels: number, detresseVue: boolean, modeleEnPanne: boolean, classifieurEnPanne: number, alertes: string[], payant: boolean, invite: boolean, pendantLePlan: () => void, depense: { jour: number; gratuit: number } | null, notees: [number, boolean][], emails: string[], destinataires: string[][], resendEnPanne: boolean
const table = (nom: string, service = '') => {
  const q: Record<string, unknown> = { then: (f: (x: unknown) => unknown) => Promise.resolve({ data: null, error: panneEcriture ? { message: 'panne' } : null }).then(f) }
  Object.assign(q, { select: () => q, eq: () => q, maybeSingle: async () => ({ data: nom === 'seances_jour' ? { terminee } : garde, error: panneLecture ? { message: 'panne' } : null }) })
  for (const op of ['upsert', 'update', 'delete']) q[op] = (l?: Record<string, unknown>) => { ecrits.push(`${service}${op} ${nom}`); if (op === 'upsert' && !panneEcriture) garde = l!; return q }
  return q
}
const supabase = {
  auth: { getUser: async () => ({ data: { user }, error: erreurAuth }) }, from: (n: string) => table(n),
  rpc: async (f: string, p: Record<string, unknown>) => (rpcs.push([f, p]), { error: f === 'enregistrer_seance' && panneEcriture ? { message: 'panne' } : null, data: f === 'ouvrir_seance' ? acces : f === 'consume_message' ? (Number(p.p_limit) > 60 ? quotaAide : quota) : f === 'etat_acces' ? { acces: payant, invite, gratuites_restantes: 0 } : (ecrits.push(f), 'id') }),
}
mock.module('../lib/supabase/server.ts', { namedExports: { createClient: async () => supabase } })
mock.module('../lib/langue-serveur.ts', { namedExports: { langue: async () => 'fr' } })
mock.module('../lib/paiement-serveur.ts', { namedExports: { admin: () => ({ from: (n: string) => table(n, 'service '), rpc: async (f: string, p: { p_micros: number; p_gratuit: boolean }) => { if (f === 'noter_depense') { notees.push([p.p_micros, p.p_gratuit]); if (depense) { depense.jour += p.p_micros; if (p.p_gratuit) depense.gratuit += p.p_micros } } if (f === 'noter_alerte') alertes.push((p as unknown as { p_code: string }).p_code); return { data: depense && { ...depense }, error: depense ? null : { message: 'panne' } } } }) } })
mock.method(globalThis, 'fetch', async (url: unknown, init: { body: string }) => {
  if (String(url).startsWith('https://api.resend.com')) { emails.push(JSON.parse(init.body).subject); destinataires.push(JSON.parse(init.body).to); return new Response('', { status: resendEnPanne ? 500 : 200 }) }
  appels++
  if (modeleEnPanne) return Response.json({ type: 'error', error: { type: 'invalid_request_error', message: 'x' } }, { status: 400 })
  if (init.body.includes('etiquette') && classifieurEnPanne-- > 0) return Response.json({ id: 'm', type: 'message', role: 'assistant', model: 'x', stop_reason: 'refusal', usage: { input_tokens: 1, output_tokens: 0 }, content: [] })
  if (init.body.includes('phrase_eleve')) pendantLePlan()
  const partie = (nature: string) => ({ titre: 'T', nature, phrase_eleve: 'mentir détruit la confiance', formulation: 'F', origine: 'eleve_seul', role: 'R', auteur: '' })
  const sortie = init.body.includes('phrase_eleve') ? { problematique: 'Pourquoi la vérité peut-elle devenir une faute ?', parties: ['reponse_simple', 'limites', 'amelioration'].map(partie), auteurs: [], pensee_avant: 'A', pensee_apres: 'B', declic: '', point_fort: 'F', point_a_travailler: 'P' }
    : init.body.includes('etiquette') ? { etiquette: 'a_cote', extrait: 'x', detresse: detresseVue, souffrance: false }
    : { reponse: 'Et si mentir sauvait une vie ?', moment: 'difficulte', apport: 'aucun', auteur: '', seance_terminee: false }
  return Response.json({ id: 'm', type: 'message', role: 'assistant', model: 'x', stop_reason: 'end_turn', usage: { input_tokens: 1000, output_tokens: 100 }, content: [{ type: 'text', text: JSON.stringify(sortie) }] })
})
type Route = (r: Request) => Promise<Response>
let chat: Route, plan: Route
before(async () => { chat = (await import('../app/api/chat/route')).POST; plan = (await import('../app/api/plan/route')).POST })

const etat: Etat4 = { v: 4, userId: 'u', dilemmeId: 101, transcript: [{ role: 'socrate', texte: 'À chaud ?' }], nEleve: 6, moment: 'difficulte', fin: null }
const appel = (f: Route, message: string, e: Etat4 = etat, dilemmeId = 101) => f(new Request('http://x', { method: 'POST', body: JSON.stringify({ dilemmeId, message, jeton: signer(e) }) }))
beforeEach(() => { classifieurEnPanne = 0; alertes = []; invite = false; pendantLePlan = () => {}; quotaAide = true; rpcs = []; garde = null; panneEcriture = panneLecture = false; user = { id: 'u' }; acces = 'ok'; quota = true; terminee = false; ecrits = []; appels = 0; detresseVue = modeleEnPanne = false; payant = true; depense = { jour: 0, gratuit: 0 }; notees = []; emails = []; destinataires = []; resendEnPanne = false; Object.assign(process.env, { RESEND_API_KEY: 'x', ALERTE_EMAIL: 'jp@exemple.fr' }) })

test('un message ordinaire : Socrate répond, la séance est gardée', async () => {
  const r = await (await appel(chat, 'bonjour')).json()
  assert.equal(r.reponse, 'Et si mentir sauvait une vie ?'); assert.equal(verifier(r.jeton, 'u')!.nEleve, 7)
  assert.deepEqual(ecrits, ['upsert seances_en_cours'])
})
test('refus avant tout appel au modèle : sans connexion, séance finie, limite du jour, jeton d’un autre dilemme', async () => {
  user = null; erreurAuth = { name: 'AuthRetryableFetchError' }; assert.equal((await appel(chat, 'bonjour')).status, 503) // Supabase en panne : pas « reconnecte-toi »
  erreurAuth = null; assert.equal((await appel(chat, 'bonjour')).status, 401); assert.equal((await appel(plan, '')).status, 401); user = { id: 'u' }
  assert.equal((await appel(chat, 'bonjour', { ...etat, fin: 'normale' })).status, 409)
  assert.equal((await appel(chat, 'bonjour', etat, 102)).status, 400)
  acces = 'deja_fait'; assert.equal((await appel(chat, 'bonjour')).status, 429); acces = 'paiement'; assert.equal((await appel(chat, 'bonjour')).status, 402); acces = 'ok'
  quota = false; const r = await appel(chat, 'bonjour'); assert.equal(r.status, 429); assert.equal(await r.text(), 'limite_messages')
  assert.equal(appels, 3) // le classifieur de détresse seul, une fois par refus d'accès
  assert.equal((await appel(plan, '', { ...etat, fin: 'normale' })).status, 429); assert.equal(appels, 3)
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
test('les limites ne cachent jamais le message d’aide, même pour un danger que seul le modèle voit', async () => {
  const voile = 'je regarde passer les trains et ce serait rapide', ambigu = "je veux mourir un jour, sinon la vie n'a plus de sens"
  for (const limite of ['limite_messages', 'limite_jour', 'deja_fait', 'paiement', 'complet']) {
    quota = limite !== 'limite_messages'; acces = quota ? limite : 'ok'; detresseVue = true
    for (const m of ['je veux mourir', voile]) assert.equal((await (await appel(chat, m)).json()).reponse, DETRESSE, limite)
    detresseVue = false; assert.equal(await (await appel(chat, ambigu)).text(), limite) // écarté par le modèle : pas d'arrêt
    modeleEnPanne = true; assert.equal((await (await appel(chat, ambigu)).json()).reponse, DETRESSE); modeleEnPanne = false
  }
  quota = true; acces = 'limite_jour'; ecrits = []; await appel(chat, 'je veux mourir'); assert.deepEqual(ecrits, []) // l'autre dilemme en cours n'est pas touché
})
test('lectures de sécurité épuisées : les mots repérés par le code décident, sans appel', async () => {
  quota = quotaAide = false
  assert.equal(await (await appel(chat, 'bonjour')).text(), 'limite_messages'); assert.equal((await (await appel(chat, 'je veux mourir un jour')).json()).reponse, DETRESSE); assert.equal(appels, 0)
})
test('aucun modèle ne répond : la réponse de secours donne le numéro d’aide', async () => {
  modeleEnPanne = true
  assert.match((await (await appel(chat, 'bonjour')).json()).reponse, /3114/)
})
test('le classifieur seul en panne : Socrate répond, mais avec le numéro d’aide, et une alerte est notée', async () => {
  classifieurEnPanne = 9
  const r = await (await appel(chat, 'mon beau-père me touche la nuit')).json()
  assert.match(r.reponse, /^Et si mentir sauvait une vie \?[^]*3114/); assert.equal(r.termine, false); assert.equal(alertes.length, 1)
  assert.match((await (await appel(chat, 'hello', { ...etat, langue: 'en' })).json()).reponse, /findahelpline|988/)
})
test('le classifieur refuse une fois : il est relu, et son avis compte', async () => {
  classifieurEnPanne = 1; detresseVue = true
  assert.equal((await (await appel(chat, 'mon beau-père me touche la nuit')).json()).reponse, DETRESSE); assert.deepEqual(alertes, [])
})
test('conversation gardée illisible : l’élève l’apprend et l’incident est noté', async () => {
  garde = { dilemme_id: 101, jeton: 'signé.autrement' }
  const r = await (await ouvrir()).json(); assert.equal(r.perdue, true); assert.equal(alertes.length, 1)
})
test('ce qui est envoyé à la base : séance comptée, conversation gardée puis relue, panne signalée', async () => {
  const r = await (await appel(chat, 'bonjour')).json()
  assert.deepEqual(rpcs.slice(0, 2), [['ouvrir_seance', { p_dilemme_id: 101, p_gratuites: 3, p_consommer: true }], ['consume_message', { p_limit: 60 }]])
  assert.equal(garde!.jeton, r.jeton); assert.equal(garde!.user_id, 'u'); assert.equal(r.gardee, undefined)
  const repris = await (await ouvrir()).json(); assert.equal(repris.reprise, true); assert.equal(repris.messages.at(-2).content, 'bonjour')
  panneLecture = true; assert.equal((await ouvrir()).status, 500) // pas de nouvelle séance par-dessus l'ancienne
  panneLecture = false; panneEcriture = true; assert.equal((await (await appel(chat, 'bonjour')).json()).gardee, false)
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
const FINI: Etat4 = { ...etat, fin: 'normale', transcript: [...etat.transcript, { role: 'eleve', texte: 'mentir détruit la confiance' }] }
test('chaque appel au modèle est ajouté à la dépense, au tarif du modèle, à part pour un compte gratuit ou invité', async () => {
  for (const [p, i, gratuit] of [[true, false, false], [false, false, true], [true, true, true]]) {
    payant = p; invite = i; notees = []; await appel(chat, 'bonjour')
    assert.deepEqual(notees.sort((a, b) => a[0] - b[0]), [[150, gratuit], [3000, gratuit]]) // 1 000 tokens lus, 100 écrits : Haiku 0,10/0,50 $, Sonnet 2/10 $ par million
    notees = []; await appel(plan, '', FINI); assert.ok(notees.length && notees.every(n => n[1] === gratuit))
  }
})
test('arrêt d’urgence : seuls les nouveaux dilemmes gratuits ou invités sont en pause', async () => {
  depense = { jour: 60e6, gratuit: 50e6 }
  assert.equal((await ouvrir()).status, 200) // abonné
  for (const [p, i] of [[false, false], [true, true]]) {
    payant = p; invite = i
    const r = await ouvrir(); assert.equal(r.status, 503); assert.equal(await r.text(), 'pause_gratuits')
    assert.equal((await appel(chat, 'bonjour')).status, 200); assert.equal((await appel(plan, '', FINI)).status, 200) // séance commencée
    garde = null
  }
  payant = invite = false; garde = { dilemme_id: 101, jeton: signer(etat) }; assert.equal((await (await ouvrir()).json()).reprise, true) // et reprise après une coupure
})
test('la dépense des abonnés ne met pas les gratuits en pause', async () => {
  payant = false; depense = { jour: 500e6, gratuit: 49.9e6 }; assert.equal((await ouvrir()).status, 200)
})
test('dépense illisible : pas de nouvelle séance gratuite, mais les abonnés et les séances commencées continuent', async () => {
  depense = null
  assert.equal((await ouvrir()).status, 200); assert.equal((await appel(chat, 'bonjour')).status, 200); assert.equal((await appel(plan, '', FINI)).status, 200)
  payant = false; garde = null; assert.equal((await ouvrir()).status, 500)
})
test('un email par palier de 15 $, une seule fois, puis un autre à l’arrêt des gratuits', async () => {
  depense = { jour: 15e6 - 1000, gratuit: 0 }; await appel(chat, 'bonjour'); await appel(chat, 'bonjour')
  assert.deepEqual(emails, ["PhiloDilemme : 15 $ dépensés aujourd'hui"]); assert.deepEqual(alertes, ['DÉPENSE IA DU JOUR'])
  depense = { jour: 30e6 - 1, gratuit: 0 }; await appel(chat, 'bonjour'); assert.equal(emails[1], "PhiloDilemme : 30 $ dépensés aujourd'hui")
  emails = []; payant = false; depense = { jour: 50e6 - 1, gratuit: 50e6 - 1 }; await appel(chat, 'bonjour'); await appel(chat, 'bonjour')
  assert.deepEqual(emails, ['PhiloDilemme : nouveaux dilemmes gratuits en pause'])
})
test('email d’alerte impossible : Socrate répond, et l’échec est noté', async () => {
  resendEnPanne = true; depense = { jour: 15e6 - 1, gratuit: 0 }
  assert.equal((await appel(chat, 'bonjour')).status, 200); assert.deepEqual(alertes, ['DÉPENSE IA DU JOUR', "EMAIL D'ALERTE NON ENVOYÉ"])
  delete process.env.RESEND_API_KEY; alertes = []; emails = []; depense = { jour: 15e6 - 1, gratuit: 0 }
  assert.equal((await appel(chat, 'bonjour')).status, 200); assert.deepEqual(emails, []); assert.equal(alertes.length, 2)
})
test('email d’essai : fermé sans secret, refusé avec un mauvais, à la seule adresse des alertes, sans rien noter', async () => {
  const { POST } = await import('../app/api/essai-alerte/route'), bon = 'x'.repeat(32)
  const essayer = (s?: string) => POST(new Request('http://x', { method: 'POST', headers: s === undefined ? {} : { authorization: `Bearer ${s}` }, body: JSON.stringify({ to: 'autre@exemple.fr' }) }))
  for (const [secret, donne] of [[undefined, ''], [undefined, 'undefined'], ['', ''], ['court', 'court'], [bon, undefined], [bon, 'y'.repeat(32)], [bon, bon + 'x']] as const) {
    if (secret === undefined) delete process.env.ESSAI_ALERTE_SECRET; else process.env.ESSAI_ALERTE_SECRET = secret
    assert.equal((await essayer(donne)).status, 404)
  }
  assert.deepEqual(emails, [])
  assert.equal((await essayer(bon)).status, 200); assert.equal(emails.length, 1); assert.deepEqual(destinataires, [['jp@exemple.fr']])
  resendEnPanne = true; const r = await essayer(bon); assert.equal(r.status, 502); assert.match(await r.text(), /Resend 500/)
  delete process.env.ESSAI_ALERTE_SECRET; assert.deepEqual([alertes, notees, appels], [[], [], 0])
})
test('réglage des seuils : virgule acceptée, valeur illisible ignorée, 0 ferme', async () => {
  const { seuils } = await import('../lib/depenses')
  const arret = (v?: string) => seuils({ ARRET_GRATUITS_USD: v }).arretGratuits
  assert.deepEqual([arret(), arret(''), arret('80'), arret('2,5'), arret('5 $'), arret('-1'), arret('0')], [50, 50, 80, 2.5, 50, 50, 0])
})

test('plan : enregistré et annoncé tel quel ; échec dit ; page rechargée pendant la génération : le premier plan reste', async () => {
  const fini: Etat4 = { ...etat, fin: 'normale', transcript: [...etat.transcript, { role: 'eleve', texte: 'mentir détruit la confiance' }] }
  const r = await (await appel(plan, '', fini)).json(); assert.equal(r.sauvegarde, true)
  const envoi = rpcs.find(([n]) => n === 'enregistrer_seance')![1]; assert.equal(envoi.p_dilemme_id, 101); assert.deepEqual(envoi.p_plan, r.plan_dissertation)
  panneEcriture = true; ecrits = []; assert.equal((await (await appel(plan, '', fini)).json()).sauvegarde, false) // l'effacement de la conversation est dans la même transaction : tests/base/regles.sql
  panneEcriture = false; rpcs = []; pendantLePlan = () => { terminee = true }
  assert.equal(await (await appel(plan, '', fini)).text(), 'plan_fait'); assert.ok(!rpcs.some(([n]) => n === 'enregistrer_seance'))
})
