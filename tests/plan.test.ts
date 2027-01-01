import { test } from 'node:test'
import assert from 'node:assert/strict'
import { structureAvalee, type LLM } from '../lib/socrate/llm'
import { genererPlan4, net } from '../lib/socrate4/plan'
import { rendreExemples } from '../lib/socrate4/attribution'
import { config4 } from '../lib/seance-serveur'
import { correctionSure, guillemets } from '../lib/socrate4/orthographe'
import { insecables } from '../lib/typographie'
import type { Etat4 } from '../lib/socrate4/types'

const dilemme = { id: 101, notion: 'La vérité', texte: 'Faut-il toujours dire la vérité ?' }
const etat: Etat4 = {
  v: 4, userId: 'u', dilemmeId: 101, nEleve: 3, moment: 'bilan', fin: 'normale',
  transcript: [
    { role: 'socrate', texte: 'À chaud ?' }, { role: 'eleve', texte: 'Oui, parce que mentir détruit la confiance' },
    { role: 'socrate', texte: 'Et si…' }, { role: 'eleve', texte: 'Là on peut mentir pour protéger quelqu’un' },
    { role: 'socrate', texte: 'Et maintenant ?' }, { role: 'eleve', texte: 'Il faut dire la vérité sauf quand elle met en danger' },
  ],
}
const partie = (nature: string, phrase_eleve: string) => ({ titre: 'T', nature, phrase_eleve, formulation: 'Version rédigée.', origine: 'eleve_seul', role: 'R', auteur: '' })
const sortie = (p3: string) => ({
  problematique: 'Pourquoi la vérité, que nous exigeons des autres, peut-elle devenir une faute ?',
  parties: [partie('reponse_simple', 'mentir détruit la confiance'), partie('limites', "on peut mentir pour protéger quelqu'un"), partie('amelioration', p3)],
  auteurs: [], pensee_avant: 'A', pensee_apres: 'B', declic: '', point_fort: 'F', point_a_travailler: 'P',
})
/** Le relecteur des thèses : fausse quand la fiche contient « THÈSE FAUSSE ». */
const relecture = (p: unknown) => {
  const textes = String((p as { messages: { content: string }[] }).messages[0].content).split(/TEXTE \d+, /).slice(1)
  return { stop_reason: 'end_turn', usage: {}, content: [{ type: 'text', text: JSON.stringify({ relectures: textes.map(t => ({ auteur: 'A', verdict: t.includes('THÈSE FAUSSE') ? 'fausse' : 'exacte', erreur: 'E', these_exacte: 'X' })) }) }] }
}
let COQUILLES: object[] = []
/** Un faux modèle qui rend ces réponses dans l'ordre (une erreur est lancée). */
const scripte = (...r: (object | Error)[]) => {
  let n = 0
  return { appels: () => n, llm: { messages: { create: async (p: unknown) => { if (JSON.stringify(p).includes('coquilles')) return { stop_reason: 'end_turn', usage: {}, content: [{ type: 'text', text: JSON.stringify({ coquilles: COQUILLES }) }] }; if (JSON.stringify(p).includes('relectures')) return relecture(p); if (JSON.stringify(p).includes('FICHE À CORRIGER')) return { stop_reason: 'end_turn', usage: {}, content: [{ type: 'text', text: JSON.stringify({ these: JSON.stringify(p).includes('INCORRIGIBLE') ? 'THÈSE FAUSSE' : 'Vraie thèse.', raisonnement: 'R', partie: 3, comment_utiliser: 'U' }) }] }; const x = r[n++]; if (x instanceof Error) throw x; return { stop_reason: 'end_turn', usage: {}, content: [{ type: 'text', text: JSON.stringify(x) }] } } } } as unknown as LLM }
}
const muet = (t: { mock: { method: Function } }) => { t.mock.method(console, 'warn', () => {}); t.mock.method(console, 'error', () => {}) }

test('phrase exacte : un seul appel, citation gardée', async () => {
  const m = scripte(sortie('Il faut dire la vérité sauf quand elle met en danger'))
  const p = await genererPlan4(m.llm, config4(), dilemme, etat)
  assert.equal(m.appels(), 1)
  assert.equal(p!.plan_dissertation.parties[2].citation_inexacte, undefined)
})

test('phrase inventée deux fois : signalée, donc jamais affichée comme une parole de l’élève', async t => {
  muet(t)
  const m = scripte(sortie('La vérité est un devoir conditionnel'), sortie('La vérité est un devoir conditionnel'))
  const p = await genererPlan4(m.llm, config4(), dilemme, etat)
  assert.equal(m.appels(), 2)
  assert.equal(p!.plan_dissertation.parties[2].citation_inexacte, true)
  assert.equal(p!.plan_dissertation.parties[0].citation_inexacte, undefined)
})

test('réécriture en panne : la première version est gardée au lieu de perdre le plan', async t => {
  muet(t)
  const p = await genererPlan4(scripte(sortie('La vérité est un devoir conditionnel'), new Error('délai')).llm, config4(), dilemme, etat)
  assert.equal(p?.plan_dissertation.parties.length, 3)
})

test('débris de structure retirés, coupe […] gardée', () => {
  assert.equal(net('Une idée.}]}]</br>'), 'Une idée.')
  assert.equal(net('Une idée […]'), 'Une idée […]')
})

test('citation : un seul message, dans l’ordre, jamais des mots recollés', async t => {
  muet(t)
  for (const [p3, exacte] of [['Il faut dire la vérité […] elle met en danger', true], ['on peut mentir … elle met en danger', false], ['elle met en danger … Il faut dire', false], ['Il … mentir', false], ['…', false]] as const) {
    const p = await genererPlan4(scripte(sortie(p3), sortie(p3)).llm, config4(), dilemme, etat)
    assert.equal(!p!.plan_dissertation.parties[2].citation_inexacte, exacte, p3)
  }
})

// La fin d'une fiche telle que le modèle l'a rendue le 30 décembre 2026 (dilemme 123) : les fiches suivantes et le bilan écrits dans son texte.
const AVALEE = `si chacun invoque le nombre des autres, personne n'agit.]]}, {"nom":"Hume","these":"Notre pitié est plus forte pour ce qui est proche.","comment_utiliser":"En deuxième partie."}],"pensee_avant":"Au début","point_a_travailler":"Qu'est-ce qui pourrait le réduire ?"`
const fiche = (nom: string, comment_utiliser: string) => ({ nom, these: 'T', contextualisation: 'C', raisonnement: 'R', comment_utiliser })
const P3 = 'Il faut dire la vérité sauf quand elle met en danger'

test('suite du JSON avalée par une fiche : le plan est redemandé, toutes les fiches sont là', async t => {
  muet(t)
  const m = scripte({ ...sortie(P3), auteurs: [fiche('Peter Singer', AVALEE)], point_fort: '' }, { ...sortie(P3), auteurs: [fiche('Peter Singer', 'En partie 3.'), fiche('Hume', 'En partie 2.')] })
  const p = await genererPlan4(m.llm, config4(), dilemme, etat)
  assert.equal(m.appels(), 2)
  assert.equal(p!.fiches_philosophes.length, 2); assert.equal(p!.point_fort, 'F')
  assert.doesNotMatch(JSON.stringify(p!.fiches_philosophes.map(f => f.comment_utiliser)), /[{}]/)
})

test('avalée deux fois : pas de plan plutôt qu’un plan abîmé ; avalée à la réécriture : la première version est gardée', async t => {
  muet(t)
  const abime = { ...sortie(P3), auteurs: [fiche('Peter Singer', AVALEE)] }
  assert.equal(await genererPlan4(scripte(abime, abime).llm, config4(), dilemme, etat), null)
  const p = await genererPlan4(scripte(sortie('La vérité est un devoir conditionnel'), abime, abime).llm, config4(), dilemme, etat)
  assert.equal(p!.plan_dissertation.parties.length, 3); assert.equal(p!.fiches_philosophes.length, 0)
})

test('un élève qui écrit des guillemets, des accolades ou un deux-points ne fait pas refuser son plan', () => {
  const schema = { properties: { nom: { type: 'string' }, auteurs: { items: { properties: { these: {} } } } } }
  for (const x of ['il dit, "Kant" : non', 'le "nom": un mot', 'content :} {bref}', 'une coupe […], […] ici']) assert.equal(structureAvalee({ a: [x] }, schema), false, x)
  assert.equal(structureAvalee({ a: [{ b: 'fin.","these":"suite' }] }, schema), true)
})

test('typographie : espaces insécables dans tous les textes d’un plan, le reste intact', () => {
  assert.deepEqual(insecables({ a: ['Pourquoi ? « Oui » : non !'], n: 3, v: null, r: 'ligne\nsuivante, Why?' }), { a: ['Pourquoi\u00a0? «\u00a0Oui\u00a0»\u00a0: non\u00a0!'], n: 3, v: null, r: 'ligne\nsuivante, Why?' })
})

// Séance du 31 décembre 2026 : « Tu as trouvé par toi-même, grâce à ton exemple du chien », alors que Socrate avait apporté le chien.
const chien: Etat4 = { ...etat, transcript: [
  { role: 'socrate', texte: 'À chaud ?' }, { role: 'eleve', texte: 'mentir détruit la confiance' },
  { role: 'socrate', texte: 'Imagine un faux message sur la mort de ton chien.', apport: 'cas_concret' }, { role: 'eleve', texte: "on peut mentir pour protéger quelqu'un, comme ma grand-mère" },
  { role: 'socrate', texte: 'La vérité peut nuire.', apport: 'piste_de_reponse' }, { role: 'eleve', texte: P3 },
] }

test('un exemple de Socrate n’est pas rendu à l’élève, celui de l’élève lui reste', () => {
  const r = (t: string) => rendreExemples(t, chien.transcript, dilemme.texte)
  assert.equal(r('Tu as trouvé par toi-même, grâce à ton exemple du chien, que tu crois.'), "Tu as trouvé, grâce à l'exemple du chien, que tu crois.")
  assert.equal(r('Pense à tes exemples du chien.'), 'Pense aux exemples du chien.')
  for (const ok of ['Tu as trouvé par toi-même, grâce à ton exemple de la grand-mère.', 'Reprends ton exemple.', 'Ton exemple du voisin.', "Ton exemple de la vérité."]) assert.equal(r(ok), ok)
})

test('« sans aide » est retiré à une partie dont Socrate a donné la piste, sans second appel', async () => {
  const m = scripte({ ...sortie(P3), point_fort: 'Tu as bien vu, par ton exemple du chien, la limite.' })
  const p = await genererPlan4(m.llm, config4(), dilemme, chien)
  assert.equal(m.appels(), 1)
  assert.deepEqual(p!.plan_dissertation.parties.map(x => x.origine), ['eleve_seul', 'eleve_seul', 'avec_aide'])
  assert.deepEqual(p!.bilan.aide, ['Partie 3 · ta réponse finale'])
  assert.equal(p!.point_fort, "Tu as bien vu, par l'exemple du chien, la limite.")
})

test('fiche fausse : corrigée seule et replacée, ou retirée avec son auteur ; le plan n’est pas refait', async t => {
  muet(t)
  const avec = (these: string) => { const s = sortie(P3); s.parties[1].auteur = 'Kant'; return { ...s, auteurs: [{ ...fiche('Kant', 'En partie 2.'), these }, fiche('Hume', 'En partie 3.')] } }
  const m = scripte(avec('THÈSE FAUSSE'))
  const p = await genererPlan4(m.llm, config4(), dilemme, etat)
  assert.equal(m.appels(), 1); assert.deepEqual(p!.fiches_philosophes.map(f => f.these_dans_discussion), ['Vraie thèse.', 'T'])
  assert.deepEqual(p!.plan_dissertation.parties.map(x => x.auteur), ['—', '—', 'Kant'])
  const q = await genererPlan4(scripte(avec('THÈSE FAUSSE INCORRIGIBLE')).llm, config4(), dilemme, etat)
  assert.deepEqual(q!.fiches_philosophes.map(f => f.nom), ['Hume']); assert.equal(q!.plan_dissertation.parties[1].auteur, '—')
})

// Textes réels de l'essai du 1er janvier 2027.
test('un texte emballé fait redemander le plan ; un texte normal, non', () => {
  const schema = { properties: { these: {} } }
  for (const t of ['Garde la nuance.|Utilise le cahier.|Conclus.|Fin.|Fin.|Fin.', 'mentir et tromper.  ton critère touche ce second terme.\n\n[Le lien est à nuancer dans ta copie.', 'Fin. Fin. Fin. Fin.']) assert.ok(structureAvalee({ a: t }, schema), t)
  for (const t of ['Il faut dire la vérité […] elle met en danger.', 'Non, non et non, dit-il.', 'nous nous demandons si la vérité compte.']) assert.ok(!structureAvalee({ a: t }, schema), t)
})

// Séance du 1er janvier 2027.
test('un guillemet droit resté seul en fin de texte est retiré, une paire est gardée', () => {
  assert.equal(net("l'amour explique le geste sans l'autoriser.\""), "l'amour explique le geste sans l'autoriser.")
  assert.equal(net('il parle de "vertu"'), 'il parle de "vertu"')
  assert.equal(net('fin."}]'), 'fin.')
})

test('partie 2 fausse : la partie 3 est une nouvelle solution ; partie 2 limitée : une amélioration', async t => {
  muet(t)
  for (const [deux, trois] of [['fausse', 'nouvelle_solution'], ['limites', 'amelioration']]) {
    const s = sortie(P3); s.parties[1].nature = deux; s.parties[2].nature = deux === 'fausse' ? 'amelioration' : 'nouvelle_solution'
    const p = await genererPlan4(scripte(s).llm, config4(), dilemme, etat)
    assert.equal(p!.plan_dissertation.parties[2].nature, trois)
  }
})

test('un défaut du plan : seuls les passages fautifs sont redemandés, le reste est gardé', async t => {
  muet(t)
  const s = sortie('phrase jamais dite par cet élève'), bonne = sortie(P3)
  const m = scripte(s, { problematique: bonne.problematique, parties: bonne.parties.map(p => ({ titre: p.titre, phrase_eleve: p.phrase_eleve, formulation: p.formulation })) })
  const p = await genererPlan4(m.llm, config4(), dilemme, etat)
  assert.equal(m.appels(), 2); assert.equal(p!.defauts_plan?.length, 0)
  assert.equal(p!.plan_dissertation.parties[2].phrase_eleve, P3); assert.equal(p!.point_fort, s.point_fort)
})

// Plan du 1er janvier 2027, 21 h 44.
test('orthographe : les coquilles réelles sont réparées, tout ce qui peut changer une idée est refusé', () => {
  const connus = new Set(['tirage', 'canot', 'refuge'])
  const sure = (fautif: string, corrige: string) => correctionSure({ fautif, corrige }, connus)
  for (const [a, b] of [['réponge', 'réponse'], ['taillermesure', 'tailler sur mesure'], ['mensogne', 'mensonge'], ['parcequ', 'parce qu']]) assert.ok(sure(a, b), a)
  for (const [a, b] of [['juste', 'injuste'], ['injuste', 'juste'], ['moral', 'amoral'], ['condamne', 'condamnera'], ['droits', 'droit'], ['juge', 'jugé'], ['peut', 'doit'], ['refuge', 'refuse'],
    ['estjuste', 'est pas juste'], ['toujours', 'jamais'], ['devoir', 'bonheur'], ['Rawls', 'Rawles'], ['Kantt', 'Kant'], ['la règle est juste', 'la règle est injuste'], ['réponge', 'réponse, selon Kant'], ['six', 'sept'], ['réponge', '']]) assert.ok(!sure(a, b), `${a} > ${b}`)
})

test('guillemets : par deux, ils deviennent français ; seul, il disparaît', () => {
  assert.equal(guillemets('retenu le hasard. ”Six chances sur sept de vivre” en est l’illustration.”'), 'retenu le hasard. « Six chances sur sept de vivre » en est l’illustration.')
  for (const ok of ['Il dit « non » et part.', "L'amour explique le geste."]) assert.equal(guillemets(ok), ok)
  assert.equal(guillemets('He says “no”.', true), 'He says “no”.'); assert.equal(guillemets('He says no.”', true), 'He says no.')
})

test('orthographe dans le plan : textes de Socrate corrigés, phrase de l’élève intacte, panne sans effet', async t => {
  muet(t); t.mock.method(console, 'log', () => {})
  const s = { ...sortie(P3), auteurs: [{ ...fiche('Hume', 'En partie 3.”'), raisonnement: 'Une règle taillermesure.' }], point_fort: 'Ta réponge est juste.' }
  s.parties[0].role = 'Elle pose ta réponge.'
  COQUILLES = [{ fautif: 'réponge', corrige: 'réponse' }, { fautif: 'taillermesure', corrige: 'tailler sur mesure' }, { fautif: 'juste', corrige: 'injuste' }, { fautif: 'confiance', corrige: 'méfiance' }]
  const p = await genererPlan4(scripte(s).llm, config4(), dilemme, etat); COQUILLES = []
  assert.equal(p!.point_fort, 'Ta réponse est juste.'); assert.equal(p!.plan_dissertation.parties[0].role, 'Elle pose ta réponse.')
  assert.equal(p!.fiches_philosophes[0].contextualisation, 'C Une règle tailler sur mesure.'); assert.equal(p!.fiches_philosophes[0].comment_utiliser, 'En partie 3.')
  assert.equal(p!.plan_dissertation.parties[0].phrase_eleve, 'mentir détruit la confiance')
  const q = await genererPlan4(scripte(s).llm, config4(), dilemme, etat)
  assert.equal(q!.point_fort, 'Ta réponge est juste.')
})
