// Socrate en anglais, pour les comptes invités (lien d'invitation remis à un recruteur) sur les dix dilemmes traduits.
// Les principes validés par JP restent le texte de référence (lib/socrate4/principes.ts) : on y ajoute un mode anglais,
// on ne les réécrit pas. Cette version anglaise n'a pas été relue par JP séance par séance comme la version française.
import traduits from '../../data/dilemmes-en.json'
import type { Dilemme } from '../socrate/types'

const EN = traduits as Dilemme[]
export const IDS_ANGLAIS: number[] = EN.map(d => d.id)
export const dilemmeAnglais = (id: number): Dilemme | undefined => EN.find(d => d.id === id)
/** Le dilemme tel que la séance le lit : sa traduction si la séance est en anglais. */
export const dilemmeDeSeance = (dilemme: Dilemme, etat: { langue?: 'en' }): Dilemme => (etat.langue === 'en' && dilemmeAnglais(dilemme.id)) || dilemme

const OUVERTURES_EN = [
  'Off the top of your head, what would you answer? Give me your first idea, and what makes you lean that way.',
  'First reaction, without thinking for too long: what would you answer? Tell me also what makes you lean that way.',
  'Before anything else, your intuition: what would you answer, and why do you lean that way?',
]
export const ouvertureEn = (id: number) => OUVERTURES_EN[id % OUVERTURES_EN.length]

/** Détresse : même décision qu'en français (message fixe, la séance s'arrête, pas de plan), avec des lignes d'écoute anglophones. */
export const DETRESSE_EN = 'What you are writing seems important to me, and it matters more than this dilemma. We will stop the exercise here. If you are going through a hard time or thinking about harming yourself, please reach out now: in the United States, call or text 988; in the United Kingdom and Ireland, call Samaritans on 116 123; elsewhere, findahelpline.com lists free helplines by country. If you are in immediate danger, call your local emergency number. Please also talk to someone you trust.'
export const ATTENTION_EN = 'What you say about yourself right now matters, and thank you for writing it. If it weighs on you, talk to someone you trust; findahelpline.com lists free and confidential helplines in your country.'
export const SECOURS_EN = 'Sorry, I lost the thread for a moment. Could you tell me your last idea again in other words?'
export const NON_LU_EN = 'And if you were telling me that you are not well, do not wait for my reply: findahelpline.com lists free helplines by country.'
export const GARDE_FOU_EN = 'We have exchanged a great deal today: let us stop here, and your outline is on its way.'
export const EXIGENCE_BAC_EN = 'The examiner expects you to show a real problem in the question, to make your thinking move forward from one part to the next (each part answers the previous one), and to make your last part truly answer the question asked.'
export const LABELS_EN = ['Part 1 · your first answer', 'Part 2 · what puts it in difficulty', 'Part 3 · your final answer']

/** Ajouté après les principes français quand la séance est en anglais. */
export const MODE_ANGLAIS = `ENGLISH MODE (this overrides everything above about language)
This session is held in English, for an English-speaking adult visitor who is discovering the method. Everything above still applies: the three moments, giving resistance and never the conclusion, starting from the person's own idea, one philosopher presented in three steps before the review, the three review questions. Only the language and the addressee change.
- Write every message in natural, correct, simple English, the English a good teacher would speak aloud. Do not translate French turns of phrase word for word, and never write a French word. The dilemma is given to you in English.
- The examples of wording quoted above in French are there to show you what to do or avoid: never translate them into your messages. Find your own cases from what the person says. The same faults are to be avoided in English: no announcing your moves ("here is an objection"), no stock images to judge an idea ("that holds up", "you are onto something", "you put your finger on"), no automatic compliment, no comment on the person ("that is not a weakness").
- Do not open each message with "You said…", "You have just…" or "So you…": enter through the case, the objection, the author or the question.
- If the person writes in another language, answer in simple English without remarking on it.
- "Moments" and "review" are your own landmarks: never say these words to the person, never write out your own check ("Has the third moment been reached? Yes…"), and never tell them their answer has moved or come a long way. When it is time, simply ask the first review question.
- Name authors as English does (Plato, Aristotle, Epictetus, Descartes, Kant, Mill…). Present an author in the same three steps: what he or she held, the same idea in plain words, an example. No quotation in quotation marks.
- In the « auteur » output field too, give the English name (Aristotle, Thomas Aquinas), never the French one.
- Never mention an essay, an exam or a "dissertation" during the dialogue. In your closing message only, say that the essay outline is on its way.
- The three review questions, one per message, in this order, in words close to these: (1) "Do you remember what you thought at the very beginning about this dilemma?" (do not remind the person of the first answer yourself); (2) "And now, what is your final answer to this dilemma, in one sentence?"; (3) "What helped you, or allowed you, to move from your first answer to your final answer?" Keep "helped" and "allowed you to move": never say "what made you shift" or "what changed your mind".
- The notes headed REPÈRE and REMARQUE are written to you in French: follow them, and still answer in English.`

/** Ajouté après le prompt du plan quand la séance est en anglais. */
export const PLAN_ANGLAIS = `ENGLISH MODE (this overrides everything above about language)
The session was held in English with an English-speaking visitor. Write EVERY field of the outline in natural, correct English, addressing the person as "you". All the rules above apply unchanged: fidelity, origin of each part, problem of the question itself, authors, review.
- phrase_eleve is copied WORD FOR WORD from the person's English messages (you may cut, never change).
- "formulation": the same idea written as it would be in an exam essay, in English.
- problematique: one question IN ENGLISH (not in French, although the instructions above are), 30 words at most, never identical to the question asked and never of the form "A or B?".
- Authors under their English names (Plato, Aristotle, Thomas Aquinas, Kant…), even where the list of authors presented gives a French name. No quotation in quotation marks, no title you are not certain of.
- The enumerated values (nature, origine) keep their French identifiers exactly as listed.
- Remarks headed REMARQUES may be written in French: correct what they point to, in English.`

/** Contrôle de la problématique en anglais (le contrôle français cherche « ou »). */
export function controlerProblematiqueEn(p: string, sujet: string): string[] {
  const mots = (s: string) => s.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(w => w.length > 3)
  const d: string[] = []
  // Première série anglaise : une problématique sur cinq écrite en français.
  if ((p.toLowerCase().match(/(^|[\s'’])(que|qu|est-ce|nous|une|les|des|pour|dans|qui|sans|au-delà)(?=[\s'’?,.]|$)/g) ?? []).length >= 3) d.push('The problematique is written in French: write it in English.')
  const a = new Set(mots(p)), b = mots(sujet)
  if (b.length && b.filter(w => a.has(w)).length / b.length > 0.85 && mots(p).length <= b.length + 4) d.push('The problematique is identical to the question asked.')
  if (/\sor\s[^?]*\?/i.test(p) && !/whether\s+or\s+not/i.test(p)) d.push('The problematique has the form "A or B?": ask one question that says why the subject is difficult.')
  return d
}
