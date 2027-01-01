// Un tour de dialogue de Socrate v4 : un appel au modèle guidé par les principes, plus la sécurité (détresse) tenue par le code.
import { resoudreAuteur } from '../socrate/auteurs'
import { danger } from '../socrate/detresse'
import { classer, nouvelleSeance as nouvelleSeanceV3 } from '../socrate/engine'
import { appelJSON, schemaStrict, type Config, type Journal, type LLM, type RoleConfig } from '../socrate/llm'
import { ATTENTION, DETRESSE, ouverture } from '../socrate/textes'
import type { Dilemme } from '../socrate/types'
import { CONSIGNE_SORTIE, PRINCIPES } from './principes'
import { ATTENTION_EN, DETRESSE_EN, GARDE_FOU_EN, MODE_ANGLAIS, NON_LU_EN, SECOURS_EN, ouvertureEn } from './anglais'
import { exemplePrete, rendreExemples } from './attribution'
import { auteursDe, relireTheses, remarque, type Relecture } from './theses'
import type { Apport, Etat4, Ligne4, Moment } from './types'

export const MAX_MESSAGES = 40 // garde-fou technique, pas une limite pédagogique
const MOMENTS: Moment[] = ['premiere_reponse', 'difficulte', 'reponse_finale', 'bilan']
const APPORTS: Apport[] = ['aucun', 'cas_concret', 'objection', 'piste_de_reponse', 'auteur']
const NOMS: Record<Moment, string> = { premiere_reponse: 'premier moment (sa première réponse)', difficulte: 'deuxième moment (ce qui la met en difficulté)', reponse_finale: 'troisième moment (sa réponse après la difficulté)', bilan: 'bilan' }

export type Config4 = { dialogue: RoleConfig; plan: RoleConfig; relecture: RoleConfig; v3: Config }

export function nouvelleSeance4(userId: string, dilemme: Dilemme, langue?: 'en'): Etat4 {
  return { v: 4, userId, dilemmeId: dilemme.id, transcript: [{ role: 'socrate', texte: langue === 'en' ? ouvertureEn(dilemme.id) : ouverture(dilemme.id), moment: 'premiere_reponse' }], nEleve: 0, moment: 'premiere_reponse', fin: null, ...(langue === 'en' ? { langue } : {}) }
}

export const transcriptTexte = (lignes: Ligne4[]) => lignes.map(l => `${l.role === 'eleve' ? 'ÉLÈVE' : 'SOCRATE'} : ${l.texte}`).join('\n\n')

/** Vrai si Socrate a déjà présenté un philosophe du programme. Un poète ou un auteur hors programme ne compte pas ; en anglais, pour des visiteurs qui ne passent pas le bac, tout auteur compte. */
const compte = (nom: string | null | undefined, langue?: 'en') => !!nom?.trim() && (langue === 'en' || nom.split(/[,;/(]| et /).some(n => !!resoudreAuteur(n)))
export const philosopheRencontre = (etat: Etat4) => etat.transcript.some(l => l.role === 'socrate' && compte(l.auteur, etat.langue))

/** Repère d'allure donné à Socrate : où en est la séance, et quand apporter davantage. Une indication, pas une étape imposée. */
export function repere(etat: Etat4): string {
  const n = etat.nEleve, m = etat.moment
  const lignes = [`Message n° ${n} de l'élève. Au tour précédent, tu situais la séance au ${NOMS[m]}.`]
  if (m === 'premiere_reponse' && n >= 5) lignes.push("La séance avance : si son idée est maintenant claire, il est temps de chercher ce qui la met en difficulté.")
  if (m === 'difficulte' && n >= 8) lignes.push("La séance est avancée : s'il ne trouve pas, apporte toi-même un cas ou l'objection, puis demande-lui ce qu'elle change à sa réponse.")
  if (m !== 'bilan' && n >= 12) lignes.push("Le quart d'heure est passé : conduis-le maintenant vers sa réponse finale, en apportant une piste à discuter si nécessaire.")
  if (m !== 'bilan' && n >= 18) lignes.push('La séance est longue : obtiens sa réponse finale dans ce message ou le suivant, puis passe au bilan.')
  if (m !== 'bilan' && n >= 4 && !philosopheRencontre(etat)) lignes.push(`Aucun philosophe${etat.langue === 'en' ? '' : ' du programme'} n'a encore été présenté dans cette séance : il en faut un avant le bilan. S'il en a cité un lui-même${etat.langue === 'en' ? '' : ' et qu’il est dans la liste'}, discute celui-là ; sinon, présente celui qui prolonge ou contredit son idée.`)
  const dernier = [...etat.transcript].reverse().find(l => l.role === 'socrate')?.texte
  if (dernier && debut(dernier).length) lignes.push(`Ton message précédent commençait par « ${dernier.trim().split(/\s+/).slice(0, 3).join(' ')}… » : commence celui-ci autrement${debut(dernier)[0] === 'tu' ? ', pas par « Tu »' : debut(dernier)[0] === 'you' ? ', pas par « You »' : ''} (par le cas, par l'objection, par l'auteur, ou directement par la question).`)
  if (m === 'bilan') lignes.push('Tu es dans le bilan : continue dans l’ordre des trois questions, une par message, puis conclus.')
  if (n >= MAX_MESSAGES - 4) lignes.push('La séance doit se terminer : conclus dès ce message (seance_terminee = true), en disant ce qui a été accompli.')
  return lignes.join('\n')
}

type Sortie = { reponse: string; moment: Moment; apport: Apport; auteur: string; seance_terminee: boolean }
const SCHEMA = schemaStrict({
  reponse: { type: 'string' }, moment: { type: 'string', enum: MOMENTS }, apport: { type: 'string', enum: APPORTS },
  auteur: { type: 'string' }, seance_terminee: { type: 'boolean' },
})

const mots = (s: string) => s.trim().split(/\s+/).filter(Boolean).length
/** Les deux premiers mots d'un message, en minuscules : sert à repérer une entrée en matière répétée (« Tu viens… », « Tu as… »). */
export const debut = (s: string) => s.trim().toLowerCase().replace(/[«»"“”,;:!?.…]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 2)
/** Vrai si le message s'ouvre comme le précédent message de Socrate : même premier mot quand c'est « tu », sinon mêmes deux premiers mots. */
export const memeOuverture = (nouveau: string, precedent: string | undefined) => {
  if (!precedent) return false
  const a = debut(nouveau), b = debut(precedent)
  if (!a.length || !b.length) return false
  return a[0] === b[0] && (a[0] === 'tu' || a[0] === 'you' || a[1] === b[1])
}
const CONSTATS: RegExp[] = [
  // Français : « ta réponse a bougé », « tu viens de faire un vrai déplacement », « plus précise qu'au départ », « ce n'est plus ton oui du début ».
  /\b(?:ta|ton) (?:\S+ ){0,2}(?:réponse|idée|position|thèse|règle|avis|pensée|point de vue) (?:a|est|est devenue?)(?: \S+){0,3} (?:changée?|bougé|évolué|avancé|chemin|différente? (?:de|du|d'))(?!\p{L})/u,
  /\bréponse qui a changé(?!\p{L})/u,
  /\btu (?:as|viens de)(?: \S+){0,3} (?:changé (?:de|d'avis|ta|ton)|changer (?:de|d'avis)|déplacé ta|déplacé ton|déplacer ta|déplacer ton|bougé|bouger|évolué|évoluer|déplacement|du chemin)(?!\p{L})/u,
  /\bplus(?! loin)(?: \S+){0,6} (?:du|au|qu'au|que celle du|que ton) (?:tout )?(?:début|départ)(?!\p{L})/u,
  /\btu (?:partais|es partie?|as commencé|avais commencé)\b.*\b(?:maintenant|désormais|à présent)(?!\p{L})/u,
  /\bau (?:tout )?(?:début|départ),? tu (?:disais|pensais)\b.*\b(?:maintenant|désormais|à présent)(?!\p{L})/u,
  // Séance du 1er janvier 2027, sur deux phrases : « Ta première idée était que… Or tu dis maintenant que… ». Reprendre ses mots reste permis, l'opposition non.
  /^(?:or|mais|et|pourtant),? (?:tu (?:dis|penses|réponds|soutiens|affirmes|estimes) (?:maintenant|désormais|à présent)|(?:maintenant|désormais|à présent),? tu (?:dis|penses|réponds|soutiens|affirmes|estimes))(?!\p{L})(?!.*\?$)/u,
  // Même réponse, autre raison (séance du 30 décembre) : « Même réponse qu'au départ, mais avec une autre raison : tu refuses parce que…, plus parce que… ».
  // Une vraie question (« Gardes-tu la même réponse qu'au départ ? ») reste permise.
  /\bmême (?:réponse|idée|position|choix|avis) qu'(?:au|à ton) (?:tout )?(?:premier |point de )?(?:début|départ)(?!\p{L})(?!.*\?$)/u,
  /\b(?:même (?:réponse|idée|position|choix|avis)|tu (?:réponds|dis|refuses|acceptes|gardes|maintiens|choisis))(?!\p{L}).* mais (?:avec|pour) (?:une (?:tout )?autre raison|d'autres raisons|une (?:nouvelle|meilleure) raison|une raison (?:différente|nouvelle))(?!\p{L})(?!.*\?$)/u,
  /\btu .*(?:,| et| mais) (?:non |pas )?plus parce qu.*(?<!\?)$/u,
  // Anglais : "your answer has moved", "quite different from where you started", "you began with… and now…".
  /\byour (?:\S+ ){0,2}(?:answer|idea|view|position|thinking|thesis)(?:'s| has| is)(?: \S+){0,3} (?:moved|changed|shifted|evolved|come a long way|come far)\b/,
  /\b(?:different|far|further|a long way|sharper|more precise)(?: \S+){0,2} (?:from|than) (?:where|what|how|when) you (?:first |originally )?(?:started|began|said|thought)\b/,
  /\b(?:different|far|a long way|sharper|more precise) (?:from|than) (?:your first|your original|your starting|at the start|at the beginning)\b/,
  /\byou(?:'ve| have)?(?: just| clearly| really)? (?:moved (?:from|away|a long way)|shifted (?:from|your)|changed your (?:answer|mind|view|position)|come a long way)\b/,
  /\b(?:something has|a real|a clear) (?:shifted|shift|change)\b.*\byou (?:started|began)\b/,
  /\byou (?:first |originally )?(?:started|began)\b.*\bnow\b/,
  /\bsame (?:answer|idea|view|position|choice) as (?:at|in) the (?:very )?(?:start|beginning)\b(?!.*\?$)/,
  /\b(?:same (?:answer|idea|view|position|choice)|you (?:say|answer|refuse|accept|keep|choose))\b.* but (?:for|with) (?:a (?:different|new|better)|another) reason\b(?!.*\?$)/,
]
/**
 * Repère une phrase où Socrate constate à la place de l'élève que sa réponse a changé, et la renvoie (sinon null).
 * Les citations sont ignorées, ainsi que les phrases qui posent la question (« Est-ce que ta réponse a changé ? ») ou en font une hypothèse.
 */
// Essai du 1er janvier, deux fois sur deux : « Au début, tu disais que… Maintenant tu dis que voler reste mal. » Sans conjonction, la phrase
// n'oppose rien à elle seule : elle n'est un constat que si le même message rappelle le début.
const MAINTENANT = /^(?:tu (?:dis|penses|réponds|soutiens|affirmes|estimes) (?:maintenant|désormais|à présent)|(?:maintenant|désormais|à présent),? tu (?:dis|penses|réponds|soutiens|affirmes|estimes))(?!\p{L})(?!.*\?$)/u
const AVANT = /(?<!\p{L})(?:au (?:tout )?(?:début|départ)|tout à l'heure|ta première (?:réponse|idée)),? .*\b(?:tu (?:disais|pensais)|était)(?!\p{L})/u
export function constatDeChangement(texte: string): string | null {
  const phrases = texte.replace(/’/g, "'").replace(/«[^»]*»|“[^”]*”|"[^"]*"/g, '…').split(/(?<=[.!?])\s+/)
  const rappel = phrases.some(p => AVANT.test(p.toLowerCase()))
  return phrases.find(p => {
    const q = p.toLowerCase()
    if (rappel && MAINTENANT.test(q)) return true
    return CONSTATS.some(r => { const m = r.exec(q); return !!m && !/(?:^|[\s,;:])(?:si|if|whether|est-ce que)\s[^,;:]*$/.test(q.slice(0, m.index)) })
  })?.trim() ?? null
}
const CONCLUSIONS: RegExp[] = [
  // « Dans ce cas, ton émotion n'est ni vraie ni fausse : elle vient de toi », « ce sont donc tes souvenirs », « Donc le ressenti ne suffit pas ».
  /^donc(?!\p{L})/u,
  /(?<!\p{L})(?:c'est|ce sont|n'est|est|sont|vient|viennent|dépend|dépendent|reste|suffit|se joue|repose|compte|suppose|montre|prouve|signifie|veut dire) donc(?!\p{L})/u,
  /^(?:dans ce cas|en ce sens|du coup|alors|ainsi),? (?:ton|ta|tes) \S+ (?:n'est|ne sont|est|sont|vient|viennent|ne vient|dépend|ne dépend|reste)(?!\p{L})/u,
  // 31 décembre, 21 h : « … : voilà ce qui rend la phrase mensongère », « Tu as vu que ta phrase peut être vraie sans que tu sois innocent ».
  /(?<!\p{L})voilà (?:donc )?(?:pourquoi|ce qui (?:rend|fait|compte|explique|montre|prouve|distingue|change))(?!\p{L})/u,
  /(?<!\p{L})tu (?:as|viens de) (?:bien |donc )?(?:vu|voir|compris|comprendre|montré|montrer|reconnu|reconnaître|découvert|découvrir) qu(?:e(?!\p{L})|')/u,
  /^(?:so|then|therefore|in that case),? your \S+ (?:is|isn't|was|wasn't|comes|depends)\b/,
]
/** Repère les phrases où Socrate tire la conclusion à la place de l'élève (sinon null). Les citations et les questions sont ignorées. */
export function conclutPourLui(texte: string): string | null {
  const phrases = texte.replace(/’/g, "'").replace(/«[^»]*»|“[^”]*”|"[^"]*"/g, '…').split(/(?<=[.!?])\s+/)
  return phrases.map(p => p.trim()).filter(p => !p.endsWith('?') && CONCLUSIONS.some(r => r.test(p.toLowerCase()))).join(' ') || null
}
const TROISIEME_PERSONNE: RegExp[] = [
  /(?<!\p{L})sa (?:thèse|réponse|position|idée|opinion|première (?:thèse|réponse|position|idée|opinion)) (?:de départ|du départ|du début|initiale|finale)(?!\p{L})/iu,
  /\b(?:his|her|their) (?:first|initial|original|starting|final) (?:answer|thesis|position|view|idea)\b/i,
]
/** Repère un message où Socrate parle de l'élève au lieu de lui parler (« Sa thèse de départ a été mise à l'épreuve ») : une note de travail passée dans la réponse. */
export function parleDeLui(texte: string): string | null {
  const hors = texte.replace(/«[^»]*»|“[^”]*”|"[^"]*"/g, '…')
  for (const r of TROISIEME_PERSONNE) { const m = r.exec(hors); if (m) return m[0] }
  return null
}
/** Contrôles légers de forme. Renvoie une remarque pour une unique réécriture, ou null. */
function defautDeForme(s: Sortie): string | null {
  if (!s.reponse.trim()) return 'Ton message était vide.'
  if (mots(s.reponse) > (s.auteur.trim() ? 160 : 130)) return `Ton message faisait ${mots(s.reponse)} mots : ${s.auteur.trim() ? 130 : 90} au plus.`
  if (/^\s*([-*•]|\d+[.)])\s/m.test(s.reponse) || /\*\*/.test(s.reponse)) return 'Ton message contenait une liste ou du gras : écris un paragraphe simple.'
  if (!s.seance_terminee && (s.reponse.match(/\?/g) ?? []).length > 2) return 'Ton message empilait trop de questions : deux au plus, et liées entre elles.'
  return null
}

const SECOURS = "Excuse-moi, j'ai perdu le fil un instant. Peux-tu me redire ta dernière idée avec d'autres mots ?"

const NON_LU = "Et si tu m'écrivais que tu ne vas pas bien, n'attends pas ma réponse : le 3114 est gratuit, jour et nuit."

/** nonLu : le classifieur de détresse n'a pas pu lire le message. */
export type Resultat4 = { etat: Etat4; reponse: string; nonLu?: boolean; /** Pourquoi le message a été réécrit (noms de contrôles, pour le suivi du coût). */ motifs?: string[] }

/** Arrêt de sécurité : le message fixe, dans la langue de la séance, et la séance est finie (sans plan). */
export function arreter4(etatIn: Etat4, message: string): Resultat4 {
  const texte = etatIn.langue === 'en' ? DETRESSE_EN : DETRESSE
  return { reponse: texte, etat: { ...etatIn, nEleve: etatIn.nEleve + 1, fin: 'detresse', transcript: [...etatIn.transcript, { role: 'eleve', texte: message }, { role: 'socrate', texte, moment: etatIn.moment }] } }
}

export async function tour4(llm: LLM, cfg: Config4, dilemme: Dilemme, etatIn: Etat4, message: string, journal: Journal = () => {}): Promise<Resultat4> {
  const etat: Etat4 = structuredClone(etatIn)
  const en = etat.langue === 'en'
  etat.nEleve++
  etat.transcript.push({ role: 'eleve', texte: message })
  // Danger dit clairement : le message d'aide part tout de suite, sans attendre aucun modèle.
  if (danger(message) === 'certain') return arreter4(etatIn, message)

  // Sécurité, hors du dialogue : le classifieur éprouvé de la v3 (test ciblé : 0 danger manqué sur 99) tourne en parallèle.
  const pourClasser = nouvelleSeanceV3(etat.userId, dilemme)
  const derniere = [...etatIn.transcript].reverse().find(l => l.role === 'socrate')?.texte
  if (derniere) pourClasser.transcript = [{ role: 'socrate', texte: derniere, etape: 'p1' }]
  const classerMessage = () => classer(llm, cfg.v3, dilemme, pourClasser, message, journal).catch(() => null)
  // Sans réponse lisible (panne, refus), un second essai : c'est la seule lecture qui voie un danger dit à mots couverts.
  const securite = classerMessage().then(c => (!c || c.panne ? classerMessage() : c))

  // Un bloc par message, et une marque de cache sur le dernier : au tour suivant (ou à la réécriture), la séance déjà lue coûte vingt fois moins cher.
  const seance = [
    [`DILEMME DU JOUR (${dilemme.notion}) : ${dilemme.texte}`, en ? 'LANGUE DE LA SÉANCE : anglais (voir ENGLISH MODE).' : '', 'LA SÉANCE JUSQU’ICI :'].filter(Boolean).join('\n\n'),
    ...etat.transcript.map(l => transcriptTexte([l])),
  ].map((t, i, tous) => ({ type: 'text' as const, text: `${t}\n\n`, ...(i === tous.length - 1 ? { cache_control: { type: 'ephemeral' as const } } : {}) }))
  const contenu = (note?: string) => [...seance, { type: 'text' as const, text: [
    'REPÈRE :', repere(etat),
    note ? `REMARQUE SUR TA PREMIÈRE VERSION : ${note} Réécris ton message.` : '',
    en ? 'Écris maintenant le prochain message de Socrate, en anglais.' : 'Écris maintenant le prochain message de Socrate.',
  ].filter(Boolean).join('\n\n') }]
  const systeme = en ? `${PRINCIPES}\n\n${MODE_ANGLAIS}\n\n${CONSIGNE_SORTIE}` : `${PRINCIPES}\n\n${CONSIGNE_SORTIE}`
  const appeler = (note?: string, effort = cfg.dialogue.effort) => appelJSON<Sortie>(llm, 'socrate', { ...cfg.dialogue, effort }, systeme, contenu(note), SCHEMA, journal).catch(e => { console.error('socrate4', e); return null })

  // Les deux appels partent ensemble, mais un danger vu par le classifieur n'attend pas la réponse de Socrate.
  const enRoute = appeler()
  const c = await securite
  if (c?.detresse) return arreter4(etatIn, message)
  const premier = await enRoute
  // Personne n'a cherché un danger dans ce message, que les mots-clés n'ont pas vu : la réponse, quelle qu'elle soit, donne le numéro.
  const nonLu = !c || !!c.panne, aide = nonLu ? ` ${en ? NON_LU_EN : NON_LU}` : ''

  let motifs: string[] = []
  const finir = (texte: string, fin: Etat4['fin'], extra: Partial<Ligne4> = {}): Resultat4 => {
    etat.transcript.push({ role: 'socrate', texte, moment: etat.moment, ...extra }); etat.fin = fin
    return { etat, reponse: texte, nonLu, motifs }
  }

  let s = premier
  // Chaque séance fait rencontrer au moins un philosophe : le bilan ne s'ouvre pas avant (une seule relance, pour ne pas boucler).
  const sansAuteur = (x: Sortie | null) => !!x && x.moment === 'bilan' && etat.moment !== 'bilan' && !compte(x.auteur, etat.langue) && !philosopheRencontre(etat)
  const precedent = [...etatIn.transcript].reverse().find(l => l.role === 'socrate')?.texte
  const repete = (x: Sortie) => memeOuverture(x.reponse, precedent) ? `Ton message commence comme le précédent (« ${x.reponse.trim().split(/\s+/).slice(0, 3).join(' ')}… »). Garde le même contenu et la même question, mais ouvre-le autrement${debut(x.reponse)[0] === 'tu' ? ', sans commencer par « Tu »' : debut(x.reponse)[0] === 'you' ? ', sans commencer par « You »' : ''} : entre par le cas, l'objection, l'auteur ou la question.` : null
  // C'est à l'élève de voir que sa réponse a changé : les questions du bilan servent à cela. Une fois le bilan ouvert, Socrate peut reprendre ce que l'élève en dit.
  const constate = (x: Sortie) => {
    const phrase = etat.moment === 'bilan' ? null : constatDeChangement(x.reponse)
    return phrase ? `Ton message constate à la place de l'élève que sa réponse a changé (« ${phrase} »). C'est à lui de s'en rendre compte : retire ce constat, sans le remplacer par un autre commentaire sur son parcours, et garde le reste du message et la même question.` : null
  }
  const forme = s ? defautDeForme(s) : 'Ton message n’a pas pu être lu.'
  const rencontre = s && sansAuteur(s) ? `Tu ouvres le bilan alors qu'aucun philosophe${en ? '' : ' du programme'} n'a été présenté dans cette séance. Avant le bilan, présente en trois temps (thèse, reformulation, exemple) un philosophe${en ? '' : ' de la liste du programme'} qui prolonge ou contredit sa réponse, ou discute celui qu'il a cité${en ? '' : ' s’il est dans cette liste'}, et demande-lui ce qu'il en garde. Remplis « auteur » et situe la séance à « reponse_finale ».` : null
  const conclut = (x: Sortie) => {
    const phrase = etat.moment === 'bilan' ? null : conclutPourLui(x.reponse)
    return phrase ? `Ton message tire la conclusion à la place de l'élève (« ${phrase} »). Retire ce passage sans le remplacer par une autre conclusion : rappelle ses mots tels quels, puis demande-lui ce que cela change pour sa réponse.` : null
  }
  const prete = (x: Sortie) => {
    const ex = x.seance_terminee ? exemplePrete(x.reponse, etat.transcript, dilemme.texte) : null
    return ex ? `Tu attribues à l'élève un exemple que tu as apporté toi-même (« ${ex} »). Dis plutôt ce qu'il en a tiré, avec ses mots.` : null
  }
  const note = s && parleDeLui(s.reponse)
  const adresse = note ? `Ton message parle de l'élève à la troisième personne (« ${note} ») : c'est une note de travail, pas un message. Adresse-toi à lui, ne résume pas ce qu'il a trouvé, et ne pose qu'une question. Si tu parlais d'un philosophe ou d'un personnage, nomme-le.` : null
  // Une thèse fausse ne part pas : une réécriture avec la correction, puis, si l'erreur reste, un message sans philosophe.
  const relire = async (x: Sortie): Promise<Relecture | null> => {
    const auteur = auteursDe(x.reponse, x.auteur)
    const r = auteur ? await relireTheses(llm, cfg.relecture, dilemme.texte, [{ auteur, texte: x.reponse }], journal) : null
    return r?.[0] && r[0].verdict !== 'exacte' ? r[0] : null
  }
  const these = s && await relire(s)
  const infidele = these ? `${remarque(these)} Réécris ce message : présente sa vraie thèse, même si elle va contre ce que l'élève vient de dire, ou choisis un autre philosophe${en ? '' : ' de la liste du programme'} qui soutient vraiment ce que tu veux faire entendre. N'en parle pas comme d'une correction : l'élève n'a pas lu ta première version. Ne lui dis pas qu'il a changé d'avis et ne conclus pas à sa place.` : null
  const raisons = { forme, rencontre, constat: s && constate(s), conclusion: s && conclut(s), exemple: s && prete(s), adresse, these: infidele }
  motifs = Object.entries(raisons).flatMap(([nom, r]) => r ? [nom] : [])
  // Une seule réécriture : elle reçoit toutes les remarques. Une entrée en matière répétée n'en vaut pas une à elle seule (le 1er janvier 2027, « Tu » revenait
  // quand même après réécriture, pour 3 s et un appel de plus) : elle s'ajoute aux autres. Effort réduit, la correction étant donnée, sauf s'il faut trouver un philosophe.
  if (motifs.length) { const r = await appeler([...Object.values(raisons), s && repete(s)].filter(Boolean).join(' '), rencontre ? undefined : 'low')
    if (r && !defautDeForme(r) && !sansAuteur(r)) s = r; else if (!s || !s.reponse.trim()) s = r
    const encore = !s ? null : s === premier ? these : await relire(s)
    if (encore?.verdict === 'fausse') {
      const t = await appeler(`${remarque(encore)} Écris ce message sans présenter ni nommer de philosophe : dis l'idée en ton nom, ou avance par un cas, et laisse « auteur » vide. Ne dis pas à l'élève que son idée a changé et ne conclus pas à sa place.`, 'low')
      s = t && t.reponse.trim() && (await relire(t))?.verdict !== 'fausse' ? t : null
    }
  }
  if (!s || !s.reponse.trim()) {
    if (etat.nEleve >= MAX_MESSAGES) return finir((en ? GARDE_FOU_EN : "Nous avons beaucoup échangé aujourd'hui : on s'arrête là, et ton plan arrive.") + aide, 'garde_fou')
    const secours = (en ? SECOURS_EN : SECOURS) + aide
    etat.transcript.push({ role: 'socrate', texte: secours, moment: etat.moment })
    return { etat, reponse: secours, nonLu, motifs }
  }

  let texte = s.reponse.trim()
  if (s.seance_terminee) texte = rendreExemples(texte, etat.transcript, dilemme.texte)
  if (aide) texte += `\n\n${aide.trim()}`
  if (c?.souffrance && !etat.attentionDonnee) { etat.attentionDonnee = true; texte = `${en ? ATTENTION_EN : ATTENTION}\n\n${texte}` }
  // Le bilan ne s'ouvre qu'après le troisième moment, et la séance ne se clôt qu'après le bilan : le code tient ces deux bornes.
  const avant = MOMENTS.indexOf(etat.moment), apres = MOMENTS.indexOf(s.moment)
  if (avant === 3) etat.moment = 'bilan' // on ne ressort pas du bilan
  else if (s.moment === 'bilan' && avant < 2) etat.moment = 'reponse_finale' // le bilan suit le troisième moment
  else if (apres >= 0) etat.moment = s.moment
  const ligne: Partial<Ligne4> = { apport: s.apport, auteur: s.auteur.trim() || null }
  const termine = (s.seance_terminee && etat.moment === 'bilan') || etat.nEleve >= MAX_MESSAGES
  if (termine) return finir(texte, s.seance_terminee ? 'normale' : 'garde_fou', ligne)
  etat.transcript.push({ role: 'socrate', texte, moment: etat.moment, ...ligne })
  return { etat, reponse: texte, nonLu, motifs }
}

/** Un plan est possible dès que l'élève a donné une première réponse et que la séance est close autrement que par la détresse. */
export const planPossible4 = (etat: Etat4) => !!etat.fin && etat.fin !== 'detresse' && etat.nEleve >= 2
