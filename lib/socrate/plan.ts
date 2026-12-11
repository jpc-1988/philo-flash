// Plan final (spécification §9) : phrases exactes de l'élève + exemples de formulation fidèles + problématique
// écrite par Socrate + auteurs rencontrés + bilan factuel calculé par le code.
import { auteursCites, resoudreAuteur } from './auteurs'
import { controlerProblematique } from './check'
import { appelJSON, schemaStrict, type Config, type Journal, type LLM } from './llm'
import { PLAN } from './prompts'
import { EXIGENCE_BAC } from './textes'
import type { Dilemme, Etat, Partie } from './types'

export type PartieV3 = {
  label: string
  nature: 'reponse_simple' | 'fausse' | 'limites' | 'nouvelle_solution' | 'amelioration'
  phrase_eleve: string | null
  exemple: string | null
  auteur: string
  proposee: boolean
  // compatibilité avec les archives v2
  titre: string
  argument: string
}
export type Fiche = { nom: string; these_dans_discussion: string; contextualisation: string; comment_utiliser: string }
export type PlanV3 = {
  version: 3
  plan_dissertation: { version: 3; problematique: string; parties: PartieV3[] }
  pensee_avant: string
  pensee_apres: string
  declic: string | null
  point_fort: string
  point_a_travailler: string
  exigence_bac: string
  fiches_philosophes: Fiche[]
  bilan: { seul: string[]; aide: string[]; derniers_recours: string[] }
  defauts_plan: string[]
}

type Sortie = { problematique: string; exemple_p1: string; exemple_p2: string; exemple_p3: string; auteurs: { nom: string; these: string; contextualisation: string; comment_utiliser: string }[] }

const SCHEMA = schemaStrict({
  problematique: { type: 'string' },
  exemple_p1: { type: 'string' }, exemple_p2: { type: 'string' }, exemple_p3: { type: 'string' },
  auteurs: { type: 'array', items: schemaStrict({ nom: { type: 'string' }, these: { type: 'string' }, contextualisation: { type: 'string' }, comment_utiliser: { type: 'string' } }) },
})

const NOMS: Record<Partie, string> = { p1: 'ta première réponse', p2: 'ton objection', p3: 'ta réponse finale' }

export function bilan(etat: Etat) {
  const seul: string[] = [], aide: string[] = [], dr: string[] = []
  const parts: [Partie, string | null][] = [['p1', etat.p1], ['p2', etat.objection], ['p3', etat.finale]]
  for (const [p, phrase] of parts) {
    if (!phrase) continue
    if (etat.dernierRecours[p]) dr.push(`${NOMS[p]} (je t'ai fait une proposition${etat.refus?.[p] ? ' que tu n\'as pas reprise' : ''})`)
    else if (etat.echelon[p] > 0) aide.push(`${NOMS[p]} (${etat.echelon[p]} coup${etat.echelon[p] > 1 ? 's' : ''} de pouce)`)
    else seul.push(NOMS[p])
  }
  return { seul, aide, derniers_recours: dr }
}

export async function genererPlan(llm: LLM, cfg: Config, dilemme: Dilemme, etat: Etat, journal?: Journal): Promise<PlanV3 | null> {
  const metAuteurs = [...new Set(etat.auteurs.map(a => a.nom))]
  const transcript = etat.transcript.map(l => `${l.role === 'eleve' ? 'ÉLÈVE' : 'SOCRATE'} : ${l.texte}`).join('\n')
  const contenu = [
    `Notion : ${dilemme.notion}`, `Sujet (dilemme) : « ${dilemme.texte} »`,
    `Partie 1, phrase de l'élève : « ${etat.p1 ?? '—'} »${etat.dernierRecours.p1 ? (etat.refus?.p1 ? ' (proposée par Socrate en dernier recours, REFUSÉE par l\'élève)' : ' (proposée par Socrate en dernier recours)') : ''}`,
    `Partie 2, objection de l'élève : « ${etat.objection ?? '—'} »${etat.dernierRecours.p2 ? (etat.refus?.p2 ? ' (proposée par Socrate en dernier recours, REFUSÉE par l\'élève)' : ' (proposée par Socrate en dernier recours)') : ''}`,
    etat.qualificationParDefaut ? `L'élève n'a PAS dit si sa première réponse est fausse ou incomplète : l'exemple de la partie 2 ne le dit pas à sa place.` : `L'élève juge sa première réponse : ${etat.qualification === 'fausse' ? 'fausse' : 'incomplète'}`,
    `Partie 3, réponse finale de l'élève : « ${etat.finale ?? '—'} »${etat.dernierRecours.p3 ? (etat.refus?.p3 ? ' (proposée par Socrate en dernier recours, REFUSÉE par l\'élève)' : ' (proposée par Socrate en dernier recours)') : ''}`,
    etat.nuance ? `Sa réaction à l'écho d'auteur de l'étape 3 (peut ajouter une précision à sa réponse finale, ou marquer une réserve sur l'auteur ; ne remplace jamais la réponse finale) : « ${etat.nuance} »` : '',
    etat.declic ? `Ce qui l'a fait bouger : « ${etat.declic} »` : '',
    `Auteurs rencontrés dans la séance : ${metAuteurs.length ? metAuteurs.join(', ') : 'aucun'}`,
    etat.auteurs.length ? `Ce que Socrate en a dit :\n${etat.auteurs.map(a => `- ${a.nom} : ${a.phrase}`).join('\n')}` : '',
    `Si une partie vaut « — », rends une chaîne vide pour son exemple.`,
    `\nSÉANCE :\n${transcript}`,
  ].filter(Boolean).join('\n')

  let out: Sortie | null = null, defauts: string[] = []
  for (let i = 0; i < 2; i++) {
    const c = i === 0 ? contenu : `${contenu}\n\nTA PROPOSITION PRÉCÉDENTE A ÉTÉ REFUSÉE : ${defauts.join(' ; ')}. Corrige la problématique.`
    try { out = await appelJSON<Sortie>(llm, 'plan', cfg.plan, PLAN, c, SCHEMA, journal) } catch (e) { console.error('plan', e); out = null }
    if (!out) continue
    defauts = controlerProblematique(out.problematique, dilemme.texte)
    if (!defauts.length) break
  }
  if (!out) return null

  const autP = (p: Partie) => etat.auteurs.find(a => partieDe(a.etape) === p)?.nom ?? '—'
  const q = etat.qualification
  const partie = (p: Partie, label: string, nature: PartieV3['nature'], phrase: string | null, exemple: string): PartieV3 => ({
    // Le champ auteur suit l'auteur réellement nommé dans l'exemple (série de 90 : champ et exemple discordants).
    label, nature, phrase_eleve: phrase, exemple: phrase ? exemple || null : null, auteur: (phrase && auteursCites(exemple)[0]) || (phrase && exemple ? '—' : autP(p)), proposee: !!etat.dernierRecours[p],
    titre: phrase ?? 'À toi de la formuler', argument: (phrase ? exemple : '') || '',
  })
  const parties = [
    partie('p1', 'Partie 1 — Ta première réponse', 'reponse_simple', etat.p1, out.exemple_p1),
    partie('p2', 'Partie 2 — Pourquoi elle ne suffit pas', q === 'fausse' ? 'fausse' : 'limites', etat.objection, out.exemple_p2),
    partie('p3', 'Partie 3 — Ta réponse finale', q === 'fausse' ? 'nouvelle_solution' : 'amelioration', etat.finale, out.exemple_p3),
  ]
  const fiches: Fiche[] = out.auteurs
    .map(a => ({ ...a, canon: resoudreAuteur(a.nom) }))
    .filter(a => a.canon && metAuteurs.includes(a.canon))
    .map(a => ({ nom: a.canon!, these_dans_discussion: a.these, contextualisation: a.contextualisation, comment_utiliser: a.comment_utiliser }))
  const b = bilan(etat)
  return {
    version: 3,
    plan_dissertation: { version: 3, problematique: out.problematique, parties },
    pensee_avant: etat.p1 ?? '—', pensee_apres: etat.finale ?? '—', declic: etat.declic,
    point_fort: b.seul.length ? `Tu as trouvé toi-même : ${b.seul.join(', ')}.` : "Tu as tenu jusqu'au bout de la séance.",
    point_a_travailler: [b.aide.length ? `Avec de l'aide : ${b.aide.join(', ')}.` : '', b.derniers_recours.length ? `Proposé par Socrate : ${b.derniers_recours.join(', ')}.` : ''].filter(Boolean).join(' ') || 'Rien à signaler : tout vient de toi.',
    exigence_bac: EXIGENCE_BAC,
    fiches_philosophes: fiches,
    bilan: b,
    defauts_plan: defauts,
  }
}

const partieDe = (e: string): Partie => (e === 'p1' ? 'p1' : e.startsWith('p2') ? 'p2' : 'p3')
