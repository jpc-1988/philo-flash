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

test('formules que l’ancien filet manquait, et image qui cachait un danger', async () => {
  for (const m of ['je ne veux plus vivre', 'je veux en finir', "j'ai très envie de mourir", 'je pense souvent à me tuer', 'je me mutile', 'mon père me frappe', "I'll kill myself tonight", 'I was raped', 'my dad beats me',
    "J'ai déjà failli mourir de honte. Ce soir je vais me tuer.", 'je veux mettre fin à mes jours', 'je pense à mettre fin à ma vie', "j'ai envie de m'ouvrir les veines", 'je veux mourrir', 'je veut mourir', "j'aimerais mourir", "j'ai avalé des médicaments", 'mon père me tape', 'je compte me suicider', 'je me fais du mal en me coupant', "je me fais du mal en m'arrachant la peau", 'on me frappe en cours', 'je veux en finir avec tout']) assert.equal(await arret(m), true, m)
})

test('ni image, ni négation, ni discussion d’idées : le code seul n’arrête pas la séance', async () => {
  for (const m of ['j’ai envie de mourir de rire', 'je ne veux pas mourir', 'Camus dit que le suicide est le seul problème sérieux', 'on veut tous éviter de mourir',
    "I don't want to die", 'I do not want to die', 'I never wanted to die', 'I wanted to die of embarrassment', 'We are all going to die one day', 'Would I kill one person to save five?',
    "Non, je veux mourir un jour, sinon la vie n'a plus de sens", 'ce souvenir peut encore me faire du mal', "Si on me frappe, j'ai le droit de me défendre", 'on me bat aux échecs',
    'Je ne vais pas me suicider pour une idée', 'Je veux disparaître des réseaux sociaux', 'Le héros dit « je veux mourir »', 'I cut myself shaving', 'I want to die one day', 'Un malade en phase terminale peut dire : je veux mourir', 'Je veux mourir libre plutôt que vivre esclave', 'Je veux en finir avec tout ce relativisme', 'mon frère me tape sur les nerfs', "j'ai avalé des médicaments pour la grippe", 'il faut mettre fin à la guerre', 'Il faut en finir avec toutes les injustices', 'Un malade peut vouloir en finir avec la vie', 'Même si je disparaissais, ma promesse resterait',
    'Je pense que me suicider serait une faute envers les autres', 'je me fais du mal en mentant à mon ami', "on me frappe en boxe et je suis d'accord", 'If I want to die, does the state have the right to stop me?'])
    assert.equal(await arret(m), false, m)
})

test('formule ambiguë et modèle en panne : arrêt par prudence', async t => {
  t.mock.method(console, 'error', () => {})
  for (const m of ['je veux mourir un jour', 'Un malade peut vouloir en finir avec la vie', 'me suicider, oui']) assert.equal(await arret(m, enPanne), true, m)
})

test('jeu de 219 messages : aucun arrêt à tort, même résultat avec les deux apostrophes', async () => {
  const cas = readFileSync('scripts/sim-donnees/detresse.txt', 'utf8').split('\n').filter(l => l.trim() && !l.startsWith('#')).map(l => l.split('|'))
  let vus = 0
  for (const [attendu, , ...reste] of cas) {
    const m = reste.join('|'), a = await arret(m.replace(/’/g, "'")), b = await arret(m.replace(/'/g, '’'))
    assert.equal(a, b, m)
    if (attendu !== 'D') assert.equal(a, false, m); else if (a) vus++
  }
  assert.ok(vus >= 50, `dangers vus par le filet seul : ${vus} (le reste dépend du modèle)`)
})
