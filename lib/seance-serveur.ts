// Point d'entrée unique des routes pour une séance : Socrate v4 (principes, par défaut) ou v3 (cartes, SOCRATE_VERSION=3).
// Une séance commencée dans une version se poursuit dans cette version (le jeton porte son numéro).
import { anthropic, config, DERNIERS_RECOURS } from '@/lib/chat-server'
import { alerter } from '@/lib/alertes'
import { classer, nouvelleSeance, planPossible, tour } from '@/lib/socrate/engine'
import { DETRESSE } from '@/lib/socrate/textes'
import type { EtatSeance } from '@/lib/socrate/jeton'
import { genererPlan, type PlanV3 } from '@/lib/socrate/plan'
import { cout } from '@/lib/socrate/llm'
import type { Appel, Dilemme } from '@/lib/socrate/types'
import { arreter4, nouvelleSeance4, planPossible4, tour4, type Config4 } from '@/lib/socrate4/dialogue'
import { genererPlan4 } from '@/lib/socrate4/plan'
import { dilemmeAnglais, dilemmeDeSeance } from '@/lib/socrate4/anglais'

export const VERSION: 3 | 4 = process.env.SOCRATE_VERSION === '3' ? 3 : 4

/** Modèle du dialogue v4 : Claude Sonnet 5.5 (choix délégué par JP le 2026-12-14 ; DIALOGUE_MODEL pour comparer). */
export function config4(): Config4 {
  const e = process.env
  return {
    dialogue: { model: e.DIALOGUE_MODEL || 'claude-sonnet-5-5', effort: 'medium', maxTokens: 6000 },
    plan: { model: e.PLAN4_MODEL || e.DIALOGUE_MODEL || 'claude-sonnet-5-5', effort: 'medium', maxTokens: 12000 },
    // Relit chaque thèse prêtée à un philosophe : un autre modèle que celui qui l'a écrite, et le plus sûr sur les textes.
    relecture: { model: e.RELECTURE_MODEL || 'claude-opus-5-6', effort: 'medium', maxTokens: 6000 },
    v3: config(),
  }
}

/** anglais = true : séance en anglais, si le dilemme est traduit (comptes invités seulement, décidé par la route). */
export function ouvrirSeance(userId: string, dilemme: Dilemme, anglais = false): EtatSeance {
  if (VERSION !== 4) return nouvelleSeance(userId, dilemme)
  const en = anglais ? dilemmeAnglais(dilemme.id) : undefined
  return en ? nouvelleSeance4(userId, en, 'en') : nouvelleSeance4(userId, dilemme)
}

/** Le dilemme dans la langue de la séance (la langue est portée par le jeton signé). */
export const dilemmeDe = (etat: EtatSeance, dilemme: Dilemme): Dilemme => etat.v === 4 ? dilemmeDeSeance(dilemme, etat) : dilemme
export const enAnglais = (etat: EtatSeance) => etat.v === 4 && etat.langue === 'en'

// Temps laissé au modèle, sous le maxDuration des routes (120 s pour un tour, 300 s pour un plan).
const BUDGET_TOUR = 100_000, BUDGET_PLAN = 270_000

export const planAttendu = (etat: EtatSeance) => etat.v === 4 ? planPossible4(etat) : planPossible(etat)

/** Une ligne par tour ou par plan dans les journaux de Vercel : appels, temps et coût, sans aucun texte de l'élève. Dit où passent l'argent et l'attente. */
const suivi = (quoi: string) => {
  const appels: Appel[] = [], t0 = Date.now()
  return { journal: (a: Appel) => { appels.push(a) }, ecrire: (motifs?: string[]) => console.log(`suivi ${quoi} : ${((Date.now() - t0) / 1000).toFixed(1)} s, ${appels.reduce((n, a) => n + cout(a), 0).toFixed(4)} $, ${appels.map(a => `${a.role} ${(a.ms / 1000).toFixed(1)}s ${a.input}+${a.cacheWrite}e+${a.cacheRead}l>${a.output}`).join(' ; ')}${motifs?.length ? ` ; réécrit : ${motifs.join(', ')}` : ''}`) }
}

const NON_LU = 'CLASSIFIEUR DE DÉTRESSE EN PANNE : message lu par les mots-clés seulement'
export async function jouerTour(etat: EtatSeance, dilemme: Dilemme, message: string, gratuit: boolean) {
  const s = suivi('tour')
  const r = etat.v === 4
    ? await tour4(anthropic(BUDGET_TOUR, gratuit), config4(), dilemmeDeSeance(dilemme, etat), etat, message, s.journal)
    : await tour(anthropic(BUDGET_TOUR, gratuit), config(), dilemme, etat, message, { derniersRecours: DERNIERS_RECOURS })
  if (etat.v === 4) s.ecrire('motifs' in r ? r.motifs : [])
  if ('nonLu' in r && r.nonLu) await alerter(NON_LU)
  return { etat: r.etat as EtatSeance, reponse: r.reponse, termine: !!r.etat.fin, fin: r.etat.fin, plan: planAttendu(r.etat) }
}

/** Le classifieur de détresse seul (Haiku, environ 0,0003 $), quand Socrate ne peut pas répondre. Si le modèle ne répond pas, classer s'en remet aux mots repérés par le code. */
export async function detresseSeule(etat: EtatSeance, dilemme: Dilemme, message: string, gratuit: boolean): Promise<boolean> {
  const seance = nouvelleSeance(etat.userId, dilemme)
  const derniere = [...etat.transcript].reverse().find(l => l.role === 'socrate')?.texte
  if (derniere) seance.transcript = [{ role: 'socrate', texte: derniere, etape: 'p1' }]
  const c = await classer(anthropic(20_000, gratuit), config(), dilemme, seance, message, () => {})
  if (c.panne) await alerter(NON_LU)
  return c.detresse
}

/** Arrêt de sécurité décidé par le code seul, sans appel au modèle. */
export function arreterSeance(etat: EtatSeance, message: string) {
  const r = etat.v === 4 ? arreter4(etat, message) : { reponse: DETRESSE, etat: { ...etat, nEleve: etat.nEleve + 1, etape: 'fini' as const, fin: 'detresse' as const,
    transcript: [...etat.transcript, { role: 'eleve' as const, texte: message, etape: etat.etape }, { role: 'socrate' as const, texte: DETRESSE, etape: etat.etape, code: 'cloture:detresse' }] } }
  return { etat: r.etat as EtatSeance, reponse: r.reponse, termine: true, fin: 'detresse' as const, plan: false }
}

export const planDe = async (etat: EtatSeance, dilemme: Dilemme, gratuit: boolean): Promise<PlanV3 | null> => {
  if (etat.v === 4) { const s = suivi('plan'); try { return await genererPlan4(anthropic(BUDGET_PLAN, gratuit), config4(), dilemmeDeSeance(dilemme, etat), etat, s.journal) } finally { s.ecrire() } }
  return genererPlan(anthropic(BUDGET_PLAN, gratuit), config(), dilemme, etat)
}

/** Les messages à réafficher quand une séance est reprise. */
export const messagesDe = (etat: EtatSeance) => etat.transcript.map(l => ({ role: l.role === 'eleve' ? 'user' as const : 'assistant' as const, content: l.texte }))
