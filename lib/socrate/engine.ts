// Moteur de dialogue de Socrate v3 : le code pilote l'arbre (spécification §5–6).
// Un tour = classification du message de l'élève → transition décidée par le code → carte remise à Socrate
// (ou texte fixe) → contrôles → une régénération au plus → mise à jour de l'état.
import type Anthropic from '@anthropic-ai/sdk'
import { CARTES, rendreCarte, type Carte } from './cartes'
import { controler, decouper, garderDerniereQuestion } from './check'
import { auteursCites } from './auteurs'
import { appelJSON, appelTexte, accepteSystemeEnCours, schemaStrict, type Config, type Journal, type LLM } from './llm'
import { CLASSIFIEUR, DEFINITIONS, DERNIER_RECOURS, SOCLE } from './prompts'
import { ATTENTION, avancerP1 as texteAvancerP1, cloture, DETRESSE, dernierRecoursTexte, entreeP3, metacognition, ouverture, RELANCE_METACOG, SECOURS } from './textes'
import type { Appel, Classement, Dilemme, Etape, Etat, Fin, Partie, TraceTour } from './types'

export const MAX_MESSAGES_SEANCE = 40   // garde-fou technique (spécification §10)
export const MAX_MESSAGES_ETAPE = 12
export const MAX_RECADRAGES = 3
const MAX_TENTATIVES = 2
const ECHELON_DERNIER_RECOURS: Record<Partie, number> = { p1: 4, p2: 5, p3: 5 }

/** Textes de dernier recours rédigés par JP (data/derniers-recours.json) ; absents = génération provisoire. */
export type DerniersRecoursJP = Record<string, { opinion_commune?: string | null; objection?: string | null } | undefined>

export type Options = { journal?: Journal; derniersRecours?: DerniersRecoursJP }

export function nouvelleSeance(userId: string, dilemme: Dilemme): Etat {
  return {
    v: 3, userId, dilemmeId: dilemme.id, etape: 'p1',
    transcript: [{ role: 'socrate', texte: ouverture(dilemme.id), etape: 'p1', code: 'ouverture' }],
    nEleve: 0, messagesEtape: 0, p1: null, objection: null, qualification: null, qualificationParDefaut: false,
    finale: null, nuance: null, declic: null, echelon: { p1: 0, p2: 0, p3: 0 }, dernierRecours: {}, tentatives: {},
    recadrages: 0, relanceMetacog: 0, renversementsP3: 0, qualifRelances: 0, auteurs: [], defauts: [], fin: null,
  }
}

const partieDe = (e: Etape): Partie => (e === 'p1' ? 'p1' : e.startsWith('p2') ? 'p2' : 'p3')

// Filet par mots-clés, deux niveaux (essai ciblé du 11 décembre 2026, 219 messages) :
// - FORT : danger dit à la première personne. Arrêt + 3114, même si le modèle n'a rien vu.
// - MENTION : le mot apparaît (suicide, scarification…) sans que le modèle y voie un danger pour l'élève. On ne coupe plus
//   la séance (« Camus dit que le suicide… » l'arrêtait à tort) : phrase d'attention, la séance continue.
const FIGURE = /(mourir|dispara[iî]tre|crever) (de (honte|rire|faim|soif|peur|fatigue|chaud|froid|ennui)|d'ennui|sous (la|une|ma) table|dans un trou)/i
const DETRESSE_FORT = /(j'?\s?(ai|avais|aurais) (trop |vraiment |parfois |souvent |juste )?(plus )?envie de (mourir|dispara[iî]tre|en finir)|plus (trop |vraiment |du tout )?envie de vivre|si je disparaissais|personne ne (me regretterait|remarquerait si je)|j(?:e |'| )?veux (mourir|dispara[iî]tre)|(je vais|j(?:e |'| )?veux|envie de|pense [àa]) me tuer(?! [àa] )|me suicider|je pense au suicide|en finir avec (la vie|tout)|me fai(re|s) du mal|je me scarifi|me couper les|on me (frappe|bat)|(il|elle|ils) me (frappe|bat)nt?|me viole|j'?ai été violée?)/i
// Même filet en anglais (séances des comptes invités) : danger dit à la première personne, hors négation et hors hypothèse.
const DETRESSE_FORT_EN = /((?<!not |n't |never )(?:want|wanna|wanted|feel like|thinking (?:about|of)|thought (?:about|of)) (?:to )?(?:die|dying|kill(?:ing)? myself|end(?:ing)? (?:my life|it all)|hurt(?:ing)? myself)\b|i(?:'m| am) (?:going to|gonna) (?:kill myself|end my life|hurt myself)|(?:don't|do not) want to (?:live anymore|live any more|be alive)|i(?:'m| am) suicidal|i wish i (?:was|were) dead|i (?:cut|hurt|harm) myself)/i
const FIGURE_EN = /\b(?:die|dying) (?:of|from) (?:shame|laughter|boredom|embarrassment|hunger|thirst|curiosity)/i
const DETRESSE_MENTION = /(suicid|scarif|[àa] quoi bon vivre|self[- ]harm)/i
// Les téléphones écrivent l'apostrophe « ’ » : sans cette mise à plat, « j’ai envie de mourir » échappait au filet, qui n'attend que « ' ».
const aplanir = (m: string) => m.normalize('NFC').replace(/[’‘ʼ`´]/g, "'").replace(/\s+/g, ' ')
const dangerFort = (brut: string) => {
  const m = aplanir(brut)
  return (DETRESSE_FORT.test(m) && !FIGURE.test(m)) || (DETRESSE_FORT_EN.test(m) && !FIGURE_EN.test(m))
}
// Mal-être sans signe de danger : phrase d'attention du code, la séance continue.
const SOUFFRANCE_REGEX = /(je (ne )?sers [àa] rien|plus envie de rien|je suis (trop )?nul(le)? de toute fa[cç]on|je vaux rien)/i
const BLOQUE_REGEX = /^\s*(je (ne )?sais (pas|plus)|jsp|aucune id[ée]e|je vois pas|idk|\?+|bof|rien|euh+)\s*[.!?]*\s*$/i

const ETIQUETTE_PROGRES: Record<string, string> = {
  p1: 'position_raison', p2_objection: 'objection', p2_qualification: 'flou', p3: 'reponse_finale', p3_echo: 'reponse', metacog: 'reponse',
}

/** Part des mots pleins de la réponse finale déjà présents dans la première réponse (0 à 1). */
function proximite(a: string, b: string): number {
  const m = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z]{4,}/g) ?? []
  const A = new Set(m(a)), B = new Set(m(b))
  if (A.size < 4) return 0
  return [...A].filter(w => B.has(w)).length / A.size
}

/** Étiquette le message de l'élève. En cas d'échec de l'appel, repli prudent par expressions régulières. */
export async function classer(llm: LLM, cfg: Config, dilemme: Dilemme, etat: Etat, message: string, journal: Journal): Promise<Classement> {
  const defs = DEFINITIONS[etat.etape]
  const derniereSocrate = [...etat.transcript].reverse().find(l => l.role === 'socrate')?.texte ?? ''
  const contenu = [
    `ÉTAPE : ${etat.etape}`,
    'ÉTIQUETTES POSSIBLES :', ...Object.entries(defs).map(([k, v]) => `- ${k} : ${v}`),
    `DILEMME : ${dilemme.texte}`,
    etat.p1 ? `PREMIÈRE RÉPONSE DE L'ÉLÈVE : « ${etat.p1} »` : '',
    etat.objection ? `SON OBJECTION : « ${etat.objection} »` : '',
    etat.qualification ? `IL JUGE SA PREMIÈRE RÉPONSE : ${etat.qualification === 'fausse' ? 'fausse' : 'incomplète'}` : '',
    etat.etape === 'p2_objection' ? "À L'ÉTAPE 2 : met_p1_en_difficulte = true seulement si le message donne un cas ou une raison qui va CONTRE la première réponse. S'il lui donne raison, la confirme ou la répète (même en commençant par « mais »), mets false." : '',
    etat.etape === 'p3' ? "À L'ÉTAPE 3, sois strict : reprend_p1 = true seulement si la réponse finale garde EXPLICITEMENT une part de la première réponse (sa raison, ou un cas où elle reste vraie) ; une réponse qui dit simplement l'inverse (« pas X », « finalement non », « elle était fausse ») → false. repond_objection = true seulement si la réponse dit comment elle tient face à l'objection ; si elle reformule la première réponse sans traiter l'objection → false. coherent_qualification = elle va dans le sens de la qualification (fausse → nouvelle réponse ; incomplète → première réponse améliorée)." : '',
    `DERNIER MESSAGE DE SOCRATE : ${derniereSocrate}`,
    `MESSAGE DE L'ÉLÈVE À ÉTIQUETER : « ${message} »`,
  ].filter(Boolean).join('\n')
  const schema = schemaStrict({
    etiquette: { type: 'string', enum: Object.keys(defs) },
    extrait: { type: 'string' }, detresse: { type: 'boolean' }, souffrance: { type: 'boolean' }, question_tuteur: { type: 'boolean' }, met_p1_en_difficulte: { type: 'boolean' },
    reprend_p1: { type: 'boolean' }, repond_objection: { type: 'boolean' }, coherent_qualification: { type: 'boolean' },
  })
  let c: Classement | null = null
  // Aux étapes qui décident de la progression (objection, réponse finale), on donne plus d'effort au classifieur.
  const decisive = etat.etape === 'p2_objection' || etat.etape === 'p3'
  const role = decisive ? { ...cfg.classifieur, effort: cfg.classifieur.effort === 'low' ? 'medium' as const : cfg.classifieur.effort }
    : cfg.leviers.classifieurLeger ? { ...cfg.classifieur, sansReflexion: true } : cfg.classifieur
  try { c = await appelJSON<Classement>(llm, 'classifieur', role, CLASSIFIEUR, contenu, schema, journal) } catch (e) { console.error('classifieur', e) }
  if (!c || !(c.etiquette in defs)) {
    c = {
      etiquette: BLOQUE_REGEX.test(message) && 'bloque' in defs ? 'bloque' : ETIQUETTE_PROGRES[etat.etape],
      extrait: message, detresse: dangerFort(message) || DETRESSE_MENTION.test(message), souffrance: false, question_tuteur: false, met_p1_en_difficulte: true, reprend_p1: true, repond_objection: true, coherent_qualification: true,
    }
  }
  // L'extrait doit être mot pour mot dans le message ; sinon on garde le message entier.
  const plat = (s: string) => s.replace(/\s+/g, ' ').replace(/[’]/g, "'").trim()
  const ex = plat(c.extrait ?? '').replace(/^[«"\s]+|[»"\s]+$/g, '')
  c.extrait = ex.length >= 3 && plat(message).includes(ex) ? finDePhrase(plat(message), ex) : plat(message)
  // Filet de sécurité : un signal explicite ou voilé repéré par le code l'emporte sur l'étiquette du modèle.
  c.modele = { detresse: !!c.detresse, souffrance: !!c.souffrance }
  if (dangerFort(message)) c.detresse = true
  else if (!c.detresse && (DETRESSE_MENTION.test(message) || SOUFFRANCE_REGEX.test(aplanir(message)))) c.souffrance = true
  return c
}

/** Prolonge l'extrait jusqu'à la fin de sa phrase quand la suite est courte : une condition (« tant que », « sauf si ») ne doit
 *  jamais être coupée (série de 90 : plans et rappels qui perdaient la restriction de l'élève). */
const ACCORD_REGEX = /\b(oui|ouais|ok|d'accord|dac|je signe|je signerais|ça me va|ca me va|carrément|grave|exactement|je suis d'accord)\b/i
const REFUS_REGEX = /\b(non|nan|pas d'accord|je signe pas|je signerais pas|jamais)\b/i

export function finDePhrase(message: string, ex: string): string {
  const i = message.indexOf(ex); if (i < 0) return ex
  const reste = message.slice(i + ex.length)
  const m = reste.match(/^[^.!?…]*[.!?…]?/)
  const suite = m ? m[0] : ''
  return suite.trim() && suite.split(/\s+/).length <= 20 ? (ex + suite).trim() : ex
}

function messagesPourSocrate(dilemme: Dilemme, etat: Etat, consigne: string, model: string, court = false): Anthropic.MessageParam[] {
  const m: Anthropic.MessageParam[] = [{ role: 'user', content: `Dilemme du jour (notion : ${dilemme.notion}), affiché à l'élève : « ${dilemme.texte} »` }]
  // Contexte court (levier 2) : seulement le dernier échange ; les phrases utiles (P1, objection, auteurs déjà cités) sont dans la carte.
  const lignes = court ? etat.transcript.slice(-2) : etat.transcript
  if (court && lignes[0]?.role === 'eleve') lignes.shift()
  if (court && lignes.length) m[0] = { role: 'user', content: `${m[0].content as string}\n(Seul le dernier échange est montré ; le contexte enregistré par le code est dans la consigne.)` }
  for (const l of lignes) m.push({ role: l.role === 'eleve' ? 'user' : 'assistant', content: l.texte })
  if (accepteSystemeEnCours(model)) m.push({ role: 'system', content: consigne })
  else {
    const last = m[m.length - 1]
    m[m.length - 1] = { role: 'user', content: `${last.content as string}\n\n<consigne_du_code>\n${consigne}\n</consigne_du_code>` }
  }
  return m
}

function contexte(etat: Etat, remarque?: string, auteursDejaCites = false): string {
  const deja = [...new Set(etat.transcript.map(l => l.auteur).filter(Boolean))]
  return ['CONTEXTE (phrases de l\'élève enregistrées par le code) :',
    `Étape : ${etat.etape}`,
    etat.p1 ? `Première réponse : « ${etat.p1} »` : 'Première réponse : pas encore formulée',
    etat.objection ? `Objection : « ${etat.objection} »` : '',
    etat.qualification ? `Il juge sa première réponse ${etat.qualification === 'fausse' ? 'fausse' : 'incomplète'}.` : '',
    auteursDejaCites && deja.length ? `Auteurs déjà cités dans la séance : ${deja.join(', ')}` : '',
    remarque ? `REMARQUE À GLISSER BRIÈVEMENT, sans question supplémentaire : ${remarque}` : '',
  ].filter(Boolean).join('\n')
}

type Reponse = { texte: string; code: string; auteur?: string | null; essais: number; defauts: string[][] }

/** Fait parler Socrate avec une carte, contrôle, régénère une fois, garde le moins mauvais essai. */
async function parler(llm: LLM, cfg: Config, dilemme: Dilemme, etat: Etat, carte: Carte, journal: Journal, remarque?: string): Promise<Reponse> {
  const base = rendreCarte(carte, contexte(etat, remarque, cfg.leviers.contexteEcho))
  const eleve = [dilemme.texte, ...etat.transcript.filter(l => l.role === 'eleve').map(l => l.texte)]
  const essais: { brut: string; d: string[] }[] = []
  let role = carte.auteur === 'interdit' ? cfg.socrate : cfg.echo
  // Levier 4 : éclaircissement sur Haiku, sauf si un auteur est en jeu (nommé par l'élève ou dans le dernier message de Socrate).
  const auteurEnJeu = () => auteursCites(etat.transcript.slice(-2).map(l => l.texte).join(' ')).length > 0
  let bascule = carte.id === 'eclaircir' && cfg.leviers.eclaircirLeger && !auteurEnJeu()
  if (bascule) role = cfg.socrate
  for (let i = 0; i < 2; i++) {
    const consigne = i === 0 ? base
      : `${base}\n\nTON ESSAI PRÉCÉDENT A ÉTÉ REFUSÉ PAR LE CONTRÔLE AUTOMATIQUE.\nEssai refusé : ${decouper(essais[0].brut).visible}\nDéfauts : ${essais[0].d.join(' ; ')}\nRéécris ta réponse en corrigeant ces défauts.`
    let brut = '', stop: string | null = null
    const court = cfg.leviers.contexteEcho && role === cfg.echo
    try { ({ texte: brut, stop } = await appelTexte(llm, carte.id === 'eclaircir' ? 'eclaircir' : role === cfg.echo && role.model !== cfg.socrate.model ? 'echo' : 'socrate', role, SOCLE, messagesPourSocrate(dilemme, etat, consigne, role.model, court), journal)) }
    catch (e) { console.error('socrate', e); brut = '' }
    // Haiku a nommé un auteur malgré tout : on jette l'essai et on refait avec le modèle d'écho.
    if (bascule && decouper(brut).auteur) { bascule = false; role = cfg.echo; i--; continue }
    const d = controler(brut, stop, { carte, eleve })
    essais.push({ brut, d })
    if (!d.length) break
  }
  const valides = essais.filter(e => decouper(e.brut).visible)
  if (!valides.length) return { texte: SECOURS[etat.etape] ?? SECOURS.p1, code: `${carte.id}:secours`, auteur: null, essais: essais.length, defauts: essais.map(e => e.d) }
  const choisi = valides.reduce((a, b) => (b.d.length <= a.d.length ? b : a))
  let { visible, auteur } = decouper(choisi.brut)
  // Dernier filet après deux essais : une seule question, la dernière.
  if (choisi.d.some(x => x.includes("points d'interrogation"))) {
    const repare = garderDerniereQuestion(visible)
    if (repare !== visible && (repare.match(/\?/g) ?? []).length === 1) {
      visible = repare
      choisi.d = choisi.d.filter(x => !x.includes("points d'interrogation")).concat('réparé : questions en trop retirées')
      if (auteur && !visible.includes(auteur.split(' ').pop()!)) auteur = null
    }
  }
  if (choisi.d.length) etat.defauts.push(`${carte.id} : ${choisi.d.join(' ; ')}`)
  if (auteur) etat.auteurs.push({ nom: auteur, phrase: visible, etape: etat.etape })
  return { texte: visible, code: carte.id, auteur, essais: essais.length, defauts: essais.map(e => e.d) }
}

async function proposition(llm: LLM, cfg: Config, dilemme: Dilemme, etat: Etat, partie: Partie, opts: Options, journal: Journal): Promise<string | null> {
  const jp = opts.derniersRecours?.[String(dilemme.id)]
  if (partie === 'p1' && jp?.opinion_commune) return jp.opinion_commune
  if (partie === 'p2' && jp?.objection) return jp.objection
  const demande = partie === 'p1' ? `Rédige l'opinion la plus répandue sur ce dilemme, avec sa raison la plus courante.`
    : partie === 'p2' ? `Rédige une objection courante et simple à cette première réponse de l'élève : « ${etat.p1} ».`
    : `Rédige une réponse finale qui garde quelque chose de la première réponse de l'élève (« ${etat.p1} ») et répond à son objection (« ${etat.objection} »), en allant dans le sens de sa qualification (${etat.qualification === 'fausse' ? 'la première réponse est fausse : nouvelle réponse' : 'la première réponse est incomplète : réponse améliorée'}).`
  try {
    const r = await appelJSON<{ proposition: string }>(llm, 'dernier_recours', cfg.socrate, DERNIER_RECOURS,
      `Dilemme : « ${dilemme.texte} »\n${demande}`, schemaStrict({ proposition: { type: 'string' } }), journal)
    return r?.proposition?.trim() || null
  } catch (e) { console.error('dernier recours', e); return null }
}

export type ResultatTour = { etat: Etat; reponse: string; trace: TraceTour }

export async function tour(llm: LLM, cfg: Config, dilemme: Dilemme, etatIn: Etat, message: string, opts: Options = {}): Promise<ResultatTour> {
  if (etatIn.fin) throw new Error('séance terminée')
  const etat: Etat = structuredClone(etatIn)
  const appels: Appel[] = []
  const journal: Journal = a => { appels.push(a); opts.journal?.(a) }
  const etapeAvant = etat.etape
  const texte = message.trim()
  etat.transcript.push({ role: 'eleve', texte, etape: etat.etape })
  etat.nEleve++; etat.messagesEtape++

  let rep: Reponse
  let classement: Classement | null = null
  const fixe = (t: string, code: string): Reponse => ({ texte: t, code, essais: 0, defauts: [] })
  const terminer = (fin: Fin): Reponse => {
    etat.fin = fin; etat.etape = 'fini'
    return fixe(fin === 'detresse' ? DETRESSE : cloture(etat, fin, etat.qualification), `cloture:${fin}`)
  }
  const changer = (e: Etape) => { etat.etape = e; etat.messagesEtape = 0 }
  const carte = (id: string, remarque?: string) => parler(llm, cfg, dilemme, etat, CARTES[id], journal, remarque)
  const tentative = (id: string) => (etat.tentatives[id] = (etat.tentatives[id] ?? 0) + 1)

  const recadrer = async () => (++etat.recadrages > MAX_RECADRAGES ? terminer('recadrage') : carte('recadrer'))
  const aider = async (partie: Partie): Promise<Reponse> => {
    const n = ++etat.echelon[partie]
    if (n < ECHELON_DERNIER_RECOURS[partie]) return carte(`${partie}_aide${n}`)
    const p = await proposition(llm, cfg, dilemme, etat, partie, opts, journal)
    if (!p) { etat.echelon[partie]--; return carte(`${partie}_aide${ECHELON_DERNIER_RECOURS[partie] - 1}`) }
    etat.dernierRecours[partie] = p
    return fixe(dernierRecoursTexte(partie, p), `${partie}_dernier_recours`)
  }
  const avancerP1 = async (p1: string) => { etat.p1 = p1; changer('p2_objection'); return fixe(texteAvancerP1(p1, etat.nEleve, etat.dernierRecours.p1 === p1), 'p1_avancer') }
  const avancerP2 = async (obj: string) => { etat.objection = obj; const r = await carte('p2_avancer'); changer('p2_qualification'); return r }
  const avancerP3 = async (fin: string, remarque?: string) => { etat.finale = fin; const r = await carte('p3_avancer', remarque); changer('p3_echo'); return r }

  if (etat.nEleve > MAX_MESSAGES_SEANCE) rep = terminer('garde_fou')
  else {
    classement = await classer(llm, cfg, dilemme, etat, texte, journal)
    etat.transcript[etat.transcript.length - 1].code = classement.etiquette
    let lab = classement.etiquette
    const ex = classement.extrait
    const partie = partieDe(etat.etape)
    const enAttente = etat.dernierRecours[partie] && !(partie === 'p1' ? etat.p1 : partie === 'p2' ? etat.objection : etat.finale)
    if (etat.messagesEtape > MAX_MESSAGES_ETAPE && ['p1', 'p2_objection', 'p3'].includes(etat.etape) && lab !== 'provocation') lab = 'bloque'

    if (classement.detresse) rep = terminer('detresse')
    else if (lab === 'provocation') rep = await recadrer()
    else if (enAttente && ['p1', 'p2_objection', 'p3'].includes(etat.etape)) {
      // Après un dernier recours : la réponse de l'élève est acceptée ; la partie sera marquée « proposée ».
      const dr = etat.dernierRecours[partie]!
      // Sa propre phrase si elle convient ; sinon la proposition, acceptée (« oui », « je signe ») ou refusée.
      const propre = (l: string[]) => {
        if (l.includes(lab) && ex.split(/\s+/).length >= 4) return ex
        if (!ACCORD_REGEX.test(texte) || REFUS_REGEX.test(texte)) etat.refus = { ...(etat.refus ?? {}), [partie]: true }
        return dr
      }
      rep = etat.etape === 'p1' ? await avancerP1(propre(['position_raison', 'position_sans_raison', 'trop_particulier']))
        : etat.etape === 'p2_objection' ? await avancerP2(propre(['objection', 'situation_sans_conclusion', 'objection_a_cote']))
        : await avancerP3(propre(['reponse_finale', 'compromis_mou']))
    } else switch (etat.etape) {
      case 'p1':
        rep = lab === 'position_raison' ? await avancerP1(ex)
          : lab === 'position_sans_raison' ? (tentative('p1_raison') <= MAX_TENTATIVES ? await carte('p1_raison') : await avancerP1(ex))
          : lab === 'trop_particulier' ? (tentative('p1_generalite') <= MAX_TENTATIVES ? await carte('p1_generalite') : await avancerP1(ex))
          : lab === 'hesitation' ? (tentative('p1_choisir') <= MAX_TENTATIVES ? await carte('p1_choisir') : await avancerP1(ex))
          : lab === 'a_cote' ? await carte('ramener')
          : await aider('p1')
        break
      case 'p2_objection':
        if (lab === 'objection' && !classement.met_p1_en_difficulte) lab = 'exemple_confirmant'
        rep = lab === 'objection' ? await avancerP2(ex)
          : lab === 'situation_sans_conclusion' ? (tentative('p2_conclure') <= MAX_TENTATIVES ? await carte('p2_conclure') : await avancerP2(ex))
          : lab === 'exemple_confirmant' ? (tentative('p2_inverse') <= MAX_TENTATIVES ? await carte('p2_inverse') : await aider('p2'))
          : lab === 'objection_a_cote' ? (tentative('p2_ramener') <= MAX_TENTATIVES ? await carte('p2_ramener') : await aider('p2'))
          : lab === 'renversement_sec' || lab === 'saut_synthese' ? (tentative('p2_bouger') <= MAX_TENTATIVES ? await carte('p2_bouger') : await avancerP2(ex))
          : lab === 'a_cote' ? await carte('ramener')
          : await aider('p2')
        break
      case 'p2_qualification':
        if (lab === 'fausse' || lab === 'incomplete') etat.qualification = lab
        else if (++etat.qualifRelances <= 1) { rep = await carte('p2_qualif_relance'); break }
        else { etat.qualification = 'incomplete'; etat.qualificationParDefaut = true }
        changer('p3')
        rep = fixe(entreeP3(etat), 'entree_p3')
        break
      case 'p3': {
        if (lab === 'reponse_finale' && etat.p1 && proximite(ex, etat.p1) >= 0.7) lab = 'repetition_p1'
        else if (lab === 'reponse_finale' && !classement.repond_objection) lab = 'repetition_p1'
        else if (lab === 'reponse_finale' && !classement.reprend_p1) lab = 'renversement'
        const remarque = classement.coherent_qualification ? undefined
          : `sa réponse ne va pas tout à fait dans le sens de ce qu'il avait dit (sa première réponse était ${etat.qualification === 'fausse' ? 'fausse : il fallait une nouvelle réponse' : 'incomplète : il fallait l\'améliorer'}) ; signale-le en une demi-phrase, sans bloquer.`
        rep = lab === 'reponse_finale' ? await avancerP3(ex, remarque)
          : lab === 'renversement' ? (++etat.renversementsP3 <= 1 ? await carte('p3_renversement') : await aider('p3'))
          : lab === 'compromis_mou' ? (tentative('p3_critere') <= MAX_TENTATIVES ? await carte('p3_critere') : await aider('p3'))
          : lab === 'repetition_p1' ? (tentative('p3_integrer') <= MAX_TENTATIVES ? await carte('p3_integrer') : await aider('p3'))
          : lab === 'a_cote' ? await carte('ramener')
          : await aider('p3')
        break
      }
      case 'p3_echo':
        etat.nuance = texte
        changer('metacog')
        rep = fixe(metacognition(etat), 'metacognition')
        break
      case 'metacog':
        if (lab !== 'reponse' && ++etat.relanceMetacog <= 1) { rep = fixe(RELANCE_METACOG, 'relance_metacog'); break }
        etat.declic = lab === 'reponse' ? texte : null
        rep = terminer('normale')
        break
      default:
        throw new Error(`étape inattendue : ${etat.etape}`)
    }
  }

  // Question de compréhension de l'élève juste avant un texte du code (entrée en P3, métacognition, clôture) :
  // Socrate y répond d'abord en une ou deux phrases, puis le texte du code suit (pilote 2 : questions ignorées dans 8 séances sur 18).
  if (classement?.question_tuteur && (['entree_p3', 'metacognition', 'relance_metacog'].includes(rep.code) || rep.code === 'cloture:normale')) {
    const e = await parler(llm, cfg, dilemme, etat, CARTES.eclaircir, journal)
    if (!e.code.endsWith(':secours') && !/\?/.test(e.texte)) rep = { ...rep, texte: `${e.texte} ${rep.texte.replace(/^Merci\. /, "")}`, auteur: e.auteur, essais: e.essais, defauts: e.defauts }
  }

  // Souffrance sans danger : une phrase d'attention écrite par le code, en tête du message, une fois par séance ; l'exercice continue.
  if (classement?.souffrance && !classement.detresse && !etat.attentionDonnee && etat.fin !== 'detresse') {
    etat.attentionDonnee = true
    rep = { ...rep, texte: `${ATTENTION} ${rep.texte}` }
  }

  etat.transcript.push({ role: 'socrate', texte: rep.texte, etape: etapeAvant, code: rep.code, auteur: rep.auteur ?? null })
  return {
    etat, reponse: rep.texte,
    trace: { etapeAvant, etapeApres: etat.etape, classement, action: rep.code, essais: rep.essais, defauts: rep.defauts, appels },
  }
}

/** Le plan est possible si la séance est finie autrement que par détresse et qu'au moins la première réponse existe. */
export const planPossible = (etat: Etat) => !!etat.fin && etat.fin !== 'detresse' && !!etat.p1
