import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { LLM } from '../lib/socrate/llm'
import { genererPlan4, net } from '../lib/socrate4/plan'
import { config4 } from '../lib/seance-serveur'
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
/** Un faux modèle qui rend ces réponses dans l'ordre (une erreur est lancée). */
const scripte = (...r: (object | Error)[]) => {
  let n = 0
  return { appels: () => n, llm: { messages: { create: async () => { const x = r[n++]; if (x instanceof Error) throw x; return { stop_reason: 'end_turn', usage: {}, content: [{ type: 'text', text: JSON.stringify(x) }] } } } } as unknown as LLM }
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
