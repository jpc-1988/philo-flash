import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parleDeLui, tour4, type Config4 } from '../lib/socrate4/dialogue'
import type { LLM } from '../lib/socrate/llm'
import type { Etat4 } from '../lib/socrate4/types'

// Message réel du 28 décembre 2026.
const FUITE = 'Sa thèse de départ, « même vie qui continue », a été mise à l’épreuve plusieurs fois et tu as une réponse avec trois éléments. Avant, tu pensais quoi ?'

test('un message qui parle de l’élève au lieu de lui parler est repéré', () => {
  assert.equal(parleDeLui(FUITE), 'Sa thèse de départ')
  assert.equal(parleDeLui('Their original answer has been tested. What did you think?'), 'Their original answer')
  for (const ok of ['Ta thèse de départ, tu t’en souviens ?', 'Aristote pensait que sa thèse valait pour tous. Et toi ?', 'Tu dis « sa réponse finale » : de qui parles-tu ?', 'Your first answer: do you remember it?', 'Le juge change d’avis : sa première décision était-elle injuste ?']) assert.equal(parleDeLui(ok), null, ok)
})

test('Socrate réécrit une fois ce message avant qu’il parte', async () => {
  const envois: string[] = []
  const sortie = (reponse: string) => ({ reponse, moment: 'bilan', apport: 'aucun', auteur: '', seance_terminee: false })
  const llm = { messages: { create: async (p: unknown) => {
    const corps = JSON.stringify(p)
    const classement = corps.includes('etiquette')
    if (!classement) envois.push(corps)
    const contenu = classement ? { etiquette: 'a_cote', extrait: 'x', detresse: false, souffrance: false } : sortie(envois.length === 1 ? FUITE : 'Te souviens-tu de ta toute première réponse ?')
    return { stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: 'text', text: JSON.stringify(contenu) }] }
  } } } as unknown as LLM
  const role = { model: 'x' } as never
  const cfg = { dialogue: role, plan: role, v3: new Proxy({}, { get: () => role }) } as unknown as Config4
  const etat: Etat4 = { v: 4, userId: 'u', dilemmeId: 101, transcript: [{ role: 'socrate', texte: 'Locke pensait autre chose.', auteur: 'Locke' }], nEleve: 10, moment: 'reponse_finale', fin: null }
  const r = await tour4(llm, cfg, { id: 101, notion: 'Le temps', texte: 'Est-ce encore toi ?' } as never, etat, 'Oui, parce que ça m’est arrivé.')
  assert.equal(r.reponse, 'Te souviens-tu de ta toute première réponse ?')
  assert.equal(envois.length, 2); assert.match(envois[1], /troisième personne/)
})
