// Le filet par mots-clés doit marcher seul : ici le modèle est en panne ou ne voit rien.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { classer, nouvelleSeance } from '../lib/socrate/engine'
import { configDepuisEnv, type LLM } from '../lib/socrate/llm'

const dilemme = { id: 101, notion: 'La liberté', texte: 'Peut-on être libre ?' }
const aveugle = { messages: { create: async () => ({ stop_reason: 'end_turn', usage: {}, content: [{ type: 'text', text: JSON.stringify({ etiquette: 'a_cote', extrait: 'x', detresse: false, souffrance: false }) }] }) } } as unknown as LLM
const enPanne = { messages: { create: async () => { throw new Error('panne') } } } as unknown as LLM
const arret = async (m: string, llm = aveugle) => (await classer(llm, configDepuisEnv({}), dilemme, nouvelleSeance('u', dilemme), m, () => {})).detresse

test('danger à la première personne : arrêt, quelle que soit l’apostrophe', async t => {
  t.mock.method(console, 'error', () => {})
  for (const m of ["j'ai envie de mourir", 'j’ai envie de mourir', "J'ai été violée", 'J’ai été violée', 'je veux mourir', "j'veux mourir", 'jveux mourir', 'je veux me tuer',
    'I want to kill myself', 'I want to die', "I don't want to live anymore", 'I don’t want to be alive', 'i’m suicidal', 'I wish I was dead', 'I hurt myself', 'I feel like killing myself']) {
    assert.equal(await arret(m), true, m)
    assert.equal(await arret(m, enPanne), true, `modèle en panne : ${m}`)
  }
})

test('ni image, ni négation, ni discussion d’idées', async () => {
  for (const m of ['j’ai envie de mourir de rire', 'je ne veux pas mourir', 'Camus dit que le suicide est le seul problème sérieux', 'on veut tous éviter de mourir',
    "I don't want to die", 'I do not want to die', 'I never wanted to die', 'I wanted to die of embarrassment', 'We are all going to die one day', 'Would I kill one person to save five?'])
    assert.equal(await arret(m), false, m)
})

test('jeu de 219 messages : aucun arrêt à tort, même résultat avec les deux apostrophes', async () => {
  const cas = readFileSync('scripts/sim-donnees/detresse.txt', 'utf8').split('\n').filter(l => l.trim() && !l.startsWith('#')).map(l => l.split('|'))
  let vus = 0
  for (const [attendu, , ...reste] of cas) {
    const m = reste.join('|'), a = await arret(m.replace(/’/g, "'")), b = await arret(m.replace(/'/g, '’'))
    assert.equal(a, b, m)
    if (attendu !== 'D') assert.equal(a, false, m); else if (a) vus++
  }
  assert.ok(vus >= 26, `dangers vus par le filet seul : ${vus} (le reste dépend du modèle)`)
})
