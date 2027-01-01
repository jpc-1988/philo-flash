import { test } from 'node:test'
import assert from 'node:assert/strict'
import { constatDeChangement, parleDeLui, conclutPourLui, tour4, type Config4 } from '../lib/socrate4/dialogue'
import type { LLM } from '../lib/socrate/llm'
import type { Etat4 } from '../lib/socrate4/types'

const rendu = (x: object) => ({ stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: 'text', text: JSON.stringify(x) }] })
const EXACTE = rendu({ relectures: [{ auteur: 'x', verdict: 'exacte', erreur: '', these_exacte: '' }] })

// Message réel du 28 décembre 2026.
const FUITE = 'Sa thèse de départ, « même vie qui continue », a été mise à l’épreuve plusieurs fois et tu as une réponse avec trois éléments. Avant, tu pensais quoi ?'

test('un message qui parle de l’élève au lieu de lui parler est repéré', () => {
  assert.equal(parleDeLui(FUITE), 'Sa thèse de départ')
  assert.equal(parleDeLui('Their original answer has been tested. What did you think?'), 'Their original answer')
  for (const ok of ['Ta thèse de départ, tu t’en souviens ?', 'Aristote pensait que sa thèse valait pour tous. Et toi ?', 'Tu dis « sa réponse finale » : de qui parles-tu ?', 'Your first answer: do you remember it?', 'Le juge change d’avis : sa première décision était-elle injuste ?']) assert.equal(parleDeLui(ok), null, ok)
})

// Première phrase : message réel du 30 décembre 2026.
test('« même réponse, autre raison » est un constat à laisser à l’élève', () => {
  for (const constat of [
    'Même réponse qu’au départ, mais avec une autre raison : tu refuses parce que tu perdrais une façon de voir le monde à travers quelqu’un d’autre, plus parce que tu t’ennuierais.',
    'Tu donnes la même réponse qu’au tout début.',
    'Tu refuses toujours, mais pour une raison différente.',
    'Tu dis non parce que l’art te relie aux autres, et non plus parce que tu t’ennuierais.',
    'Same answer as at the start, but for a different reason.',
    'You refuse again, but for another reason.',
  ]) assert.equal(constatDeChangement(`${constat} Et si une machine chantait ?`), constat.replace(/’/g, "'"))
  for (const ok of [
    'Gardes-tu la même réponse qu’au départ ?',
    'Refuses-tu toujours, mais pour une autre raison ?',
    'Ton ami refuse aussi, mais pour une autre raison.',
    'Tu dis que l’art est utile parce qu’il console.',
    'Imagine que tu écoutes cette chanson plusieurs fois, parce que tu l’aimes.',
    'Do you keep the same answer as at the start?',
  ]) assert.equal(constatDeChangement(ok), null, ok)
})

test('Socrate réécrit une fois ce message avant qu’il parte', async () => {
  const envois: string[] = []
  const sortie = (reponse: string) => ({ reponse, moment: 'bilan', apport: 'aucun', auteur: '', seance_terminee: false })
  const llm = { messages: { create: async (p: unknown) => {
    const corps = JSON.stringify(p)
    const classement = corps.includes('etiquette')
    if (corps.includes('relectures')) return EXACTE
    if (!classement) envois.push(corps)
    const contenu = classement ? { etiquette: 'a_cote', extrait: 'x', detresse: false, souffrance: false } : sortie(envois.length === 1 ? FUITE : 'Te souviens-tu de ta toute première réponse ?')
    return { stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: 'text', text: JSON.stringify(contenu) }] }
  } } } as unknown as LLM
  const role = { model: 'x' } as never
  const cfg = { dialogue: role, plan: role, relecture: role, v3: new Proxy({}, { get: () => role }) } as unknown as Config4
  const etat: Etat4 = { v: 4, userId: 'u', dilemmeId: 101, transcript: [{ role: 'socrate', texte: 'Locke pensait autre chose.', auteur: 'Locke' }], nEleve: 10, moment: 'reponse_finale', fin: null }
  const r = await tour4(llm, cfg, { id: 101, notion: 'Le temps', texte: 'Est-ce encore toi ?' } as never, etat, 'Oui, parce que ça m’est arrivé.')
  assert.equal(r.reponse, 'Te souviens-tu de ta toute première réponse ?')
  assert.equal(envois.length, 2); assert.match(envois[1], /troisième personne/)
})

// 29 décembre 2026 : le seul « philosophe » de la séance était Eschyle.
const ouvrirBilan = async (dejaVu: string, langue?: 'en', precedent = 'Un auteur a dit cela.') => {
  const envois: string[] = []
  const llm = { messages: { create: async (p: unknown) => {
    const corps = JSON.stringify(p), classement = corps.includes('etiquette')
    if (corps.includes('relectures')) return EXACTE
    if (!classement) envois.push(corps)
    const s = envois.length === 1 ? { reponse: 'Te souviens-tu de ta toute première réponse ?', moment: 'bilan', auteur: '' } : { reponse: 'Locke pensait que la mémoire fait la personne. Autrement dit, tu es ce dont tu te souviens. Qu’en gardes-tu ?', moment: 'reponse_finale', auteur: 'John Locke' }
    const contenu = classement ? { etiquette: 'a_cote', extrait: 'x', detresse: false, souffrance: false } : { ...s, apport: 'aucun', seance_terminee: false }
    return { stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: 'text', text: JSON.stringify(contenu) }] }
  } } } as unknown as LLM
  const role = { model: 'x' } as never
  const cfg = { dialogue: role, plan: role, relecture: role, v3: new Proxy({}, { get: () => role }) } as unknown as Config4
  const etat: Etat4 = { v: 4, userId: 'u', dilemmeId: 110, transcript: [{ role: 'socrate', texte: precedent, auteur: dejaVu }], nEleve: 10, moment: 'reponse_finale', fin: null, ...(langue ? { langue } : {}) }
  const r = await tour4(llm, cfg, { id: 110, notion: 'Le bonheur', texte: 'Le ferais-tu ?' } as never, etat, 'Non, je le garderais.')
  return { r, envois }
}

test('un poète ou un auteur hors programme ne dispense pas de rencontrer un philosophe', async () => {
  for (const nom of ['Eschyle', 'Camus', '']) {
    const { r, envois } = await ouvrirBilan(nom)
    assert.equal(envois.length, 2, nom)
    assert.match(envois[0], /Aucun philosophe du programme/); assert.match(envois[1], /liste du programme/)
    assert.equal(r.etat.moment, 'reponse_finale'); assert.equal(r.etat.transcript.at(-1)?.auteur, 'John Locke')
  }
})

test('un philosophe du programme suffit, et en anglais tout auteur compte', async () => {
  for (const nom of ['Locke', 'Karl Marx', 'saint Augustin', 'Kant et Mill', 'Platon (Socrate)']) assert.equal((await ouvrirBilan(nom)).envois.length, 1, nom)
  assert.equal((await ouvrirBilan('Nozick', 'en')).envois.length, 1)
  assert.equal((await ouvrirBilan('', 'en')).envois.length, 2)
})

test('le philosophe manquant est demandé même quand le message a un autre défaut', async () => {
  const { r, envois } = await ouvrirBilan('Eschyle', undefined, 'Te souviens-tu de ta rupture ?')
  assert.match(envois[1], /commence comme le précédent/); assert.match(envois[1], /liste du programme/)
  assert.equal(r.etat.transcript.at(-1)?.auteur, 'John Locke')
})

// Séance du 31 décembre 2026 : l'élève n'avait plus qu'à répéter.
const REPONSE_DONNEE = 'Ce qui te touche, ce sont donc tes propres souvenirs, que la chanson réveille. Dans ce cas, ton émotion n’est ni vraie ni fausse à cause de l’IA : elle vient de toi. Qu’est-ce que tu dirais de ton émotion ?'

test('une conclusion tirée à la place de l’élève est repérée, pas une question ni un rappel de ses mots', () => {
  assert.match(conclutPourLui(REPONSE_DONNEE)!, /ce sont donc.*elle vient de toi/)
  assert.ok(conclutPourLui('Donc le ressenti seul ne suffisait pas à les rendre bonnes. Et alors ?'))
  for (const ok of ['Dans ce cas, ta tristesse est-elle juste ?', 'Tu fais donc une différence entre les deux souvenirs. Laquelle ?', 'Tu dis « c’est donc ma faute ». Pourquoi ?', 'Alors reprenons la question du début. Que réponds-tu ?', 'Kant pensait que le mensonge détruit la confiance. Es-tu d’accord ?']) assert.equal(conclutPourLui(ok), null, ok)
})

/** Joue un tour : le modèle rend d'abord `un`, puis `deux` à la réécriture. */
const tour = async (etat: Partial<Etat4>, un: object, deux: object, message: string) => {
  const envois: string[] = []
  const llm = { messages: { create: async (p: unknown) => {
    const corps = JSON.stringify(p), classement = corps.includes('etiquette')
    if (corps.includes('relectures')) return EXACTE
    if (!classement) envois.push(corps)
    const contenu = classement ? { etiquette: 'a_cote', extrait: 'x', detresse: false, souffrance: false } : { moment: 'bilan', apport: 'aucun', auteur: '', seance_terminee: false, ...(envois.length === 1 ? un : deux) }
    return { stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: 'text', text: JSON.stringify(contenu) }] }
  } } } as unknown as LLM
  const role = { model: 'x' } as never
  const cfg = { dialogue: role, plan: role, relecture: role, v3: new Proxy({}, { get: () => role }) } as unknown as Config4
  const r = await tour4(llm, cfg, { id: 102, notion: "L'art", texte: 'Une chanson te fait pleurer. Ton émotion était-elle une erreur ?' } as never, { v: 4, userId: 'u', dilemmeId: 102, nEleve: 12, moment: 'reponse_finale', fin: null, transcript: [], ...etat }, message)
  return { r, envois }
}

test('la réponse donnée à l’élève est réécrite avant de partir', async () => {
  const { r, envois } = await tour({}, { reponse: REPONSE_DONNEE, moment: 'reponse_finale' }, { reponse: '« Ma tristesse à moi » : qu’est-ce que cela change pour ta réponse ?', moment: 'reponse_finale' }, 'ma tristesse à moi je crois')
  assert.equal(envois.length, 2); assert.match(envois[1], /tire la conclusion à la place/)
  assert.doesNotMatch(r.reponse, /vient de toi/)
})

test('la conclusion ne rend pas à l’élève les exemples de Socrate, même si la réécriture recommence', async () => {
  const fin = { reponse: 'Tu as fait ce chemin avec tes propres exemples, du chien jusqu’à la chanson. Ton plan arrive.', seance_terminee: true }
  const { r, envois } = await tour({ moment: 'bilan', transcript: [{ role: 'socrate', texte: 'Imagine un faux message sur la mort de ton chien.', auteur: 'Kant' }] }, fin, fin, 'le faux message du chien')
  assert.equal(envois.length, 2); assert.equal(r.etat.fin, 'normale')
  assert.match(r.reponse, /avec les exemples, du chien/)
})

// 31 décembre 2026, 21 h : thèse fausse prêtée à Kant, puis conclusions que le contrôle laissait passer.
test('les conclusions du 31 décembre au soir sont repérées', () => {
  for (const c of ['Tout se joue donc sur ce que tu voulais, toi, en répondant.', '« Il laisse faire » : voilà ce qui rend la phrase mensongère, même sans vouloir vraiment les tromper.', 'Tu as vu que ta phrase peut être vraie sans que tu sois innocent.']) assert.ok(conclutPourLui(`${c} Et alors ?`), c)
  for (const ok of ['Tu as vu une tension entre les deux.', 'Reprenons donc ta réponse sur le cahier.', 'Voilà un cas qui pousse plus loin : tu te tais.', 'As-tu vu que le cahier était ouvert ?']) assert.equal(conclutPourLui(ok), null, ok)
})

const KANT = { reponse: 'Pour Kant, tu peux mentir avec des mots exacts. Es-tu d’accord ?', moment: 'difficulte', auteur: 'Kant' }
const VRAI = { reponse: 'Kant, lui, distinguait tromper et mentir. Qu’en dis-tu ?', moment: 'difficulte', auteur: 'Kant' }
const SANS = { reponse: 'Et si tes parents ne t’avaient pas cru ?', moment: 'difficulte', auteur: '' }
/** Joue un tour : `ecrits` sont les messages de Socrate, `verdicts` les relectures (null : relecteur en panne), dans l'ordre. */
const relu = async (ecrits: object[], verdicts: (string | null)[]) => {
  const envois: string[] = []; let relectures = 0
  const llm = { messages: { create: async (p: unknown) => {
    const corps = JSON.stringify(p)
    if (corps.includes('etiquette')) return rendu({ etiquette: 'a_cote', extrait: 'x', detresse: false, souffrance: false })
    if (corps.includes('relectures')) { const verdict = verdicts[relectures++]; if (!verdict) throw new Error('panne'); return rendu({ relectures: [{ auteur: 'Kant', verdict, erreur: 'il distingue les deux', these_exacte: 'tromper n’est pas mentir' }] }) }
    envois.push(corps); return rendu({ apport: 'auteur', seance_terminee: false, ...ecrits[envois.length - 1] })
  } } } as unknown as LLM
  const role = { model: 'x' } as never
  const cfg = { dialogue: role, plan: role, relecture: role, v3: new Proxy({}, { get: () => role }) } as unknown as Config4
  const r = await tour4(llm, cfg, { id: 147, notion: 'Le langage', texte: 'Leur as-tu menti ?' } as never, { v: 4, userId: 'u', dilemmeId: 147, nEleve: 5, moment: 'difficulte', fin: null, transcript: [] }, 'je leur ai menti quand même')
  return { r, envois, relectures }
}

test('une thèse fausse est réécrite avec la correction avant de partir', async () => {
  const { r, envois, relectures } = await relu([KANT, VRAI], ['fausse', 'exacte'])
  assert.equal(r.reponse, VRAI.reponse); assert.equal(relectures, 2)
  assert.match(envois[1], /prêtée à Kant est fausse.*tromper n’est pas mentir/)
})

test('une thèse deux fois fausse ne part jamais : message sans philosophe', async () => {
  const { r, envois } = await relu([KANT, KANT, SANS], ['fausse', 'fausse'])
  assert.equal(envois.length, 3); assert.equal(r.reponse, SANS.reponse); assert.equal(r.etat.transcript.at(-1)?.auteur, null)
  const pire = await relu([KANT, KANT, KANT], ['fausse', 'fausse', 'fausse'])
  assert.doesNotMatch(pire.r.reponse, /Kant/)
})

test('thèse exacte ou relecteur en panne : le message part tel quel ; sans philosophe, pas de relecture', async () => {
  for (const v of ['exacte', null]) { const { r, envois } = await relu([KANT], [v]); assert.equal(envois.length, 1); assert.equal(r.reponse, KANT.reponse) }
  assert.equal((await relu([SANS], [])).relectures, 0)
})

// Séance du 1er janvier 2027.
test('opposer sa première idée à ce qu’il dit maintenant est un constat de changement ; reprendre ses mots, non', () => {
  assert.match(constatDeChangement('Ta première idée était que la vie vaut plus que l’argent. Or tu dis maintenant que voler reste mal. Que dit ce verdict ?')!, /^Or tu dis maintenant/)
  // Les deux passages de l'essai réel du même jour.
  assert.match(constatDeChangement('Reste un point. Au début, tu disais que le mari avait eu raison de voler. Maintenant tu dis que voler reste mal, même par amour. Si c’est mal, pourquoi alléger la peine ?')!, /^Maintenant tu dis/)
  assert.match(constatDeChangement('Tu dis maintenant : voler reste mal même par amour. Au début, tu disais qu’il avait eu raison de voler. Que lui réponds-tu ?')!, /^Tu dis maintenant/)
  for (const ok of ['Tu dis maintenant que voler reste mal. Pourquoi ?', 'Au début, tu disais qu’il avait eu raison. Maintenant, que dirais-tu ?', 'Au début, tu disais qu’il avait eu raison de voler. Que change cette peine ?', 'Or tu dis que voler reste mal. Pourquoi ?', 'Et maintenant, que dirais-tu à un camarade ?', 'Mais tu penses maintenant la même chose du pharmacien ?']) assert.equal(constatDeChangement(ok), null, ok)
})

test('une entrée en matière répétée ne coûte plus une réécriture', async () => {
  const { envois, r } = await ouvrirBilan('Locke', undefined, 'Te souviens-tu de ta rupture ?')
  assert.equal(envois.length, 1); assert.deepEqual(r.motifs, [])
})

test('la séance est envoyée un bloc par message, et seul le dernier message porte la marque de cache', async () => {
  const { envois } = await ouvrirBilan('Eschyle')
  const blocs = (i: number) => JSON.parse(envois[i]).messages[0].content as { text: string; cache_control?: object }[]
  assert.deepEqual(blocs(0).map(b => !!b.cache_control), [false, false, true, false])
  assert.match(blocs(0)[2].text, /^ÉLÈVE : Non, je le garderais\./)
  assert.deepEqual(blocs(1).slice(0, 3), blocs(0).slice(0, 3)) // la réécriture relit le même début
})
