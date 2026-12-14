// Point d'entrée unique des routes pour une séance : Socrate v4 (principes, par défaut) ou v3 (cartes, SOCRATE_VERSION=3).
// Une séance commencée dans une version se poursuit dans cette version (le jeton porte son numéro).
import { anthropic, config, DERNIERS_RECOURS } from '@/lib/chat-server'
import { nouvelleSeance, planPossible, tour } from '@/lib/socrate/engine'
import type { EtatSeance } from '@/lib/socrate/jeton'
import { genererPlan, type PlanV3 } from '@/lib/socrate/plan'
import type { Dilemme } from '@/lib/socrate/types'
import { nouvelleSeance4, planPossible4, tour4, type Config4 } from '@/lib/socrate4/dialogue'
import { genererPlan4 } from '@/lib/socrate4/plan'

export const VERSION: 3 | 4 = process.env.SOCRATE_VERSION === '3' ? 3 : 4

/** Modèle du dialogue v4 : Claude Sonnet 5.5 (choix délégué par JP le 2026-12-14 ; DIALOGUE_MODEL pour comparer). */
export function config4(): Config4 {
  const e = process.env
  return {
    dialogue: { model: e.DIALOGUE_MODEL || 'claude-sonnet-5-5', effort: 'medium', maxTokens: 6000 },
    plan: { model: e.PLAN4_MODEL || e.DIALOGUE_MODEL || 'claude-sonnet-5-5', effort: 'medium', maxTokens: 12000 },
    v3: config(),
  }
}

export const ouvrirSeance = (userId: string, dilemme: Dilemme): EtatSeance => VERSION === 4 ? nouvelleSeance4(userId, dilemme) : nouvelleSeance(userId, dilemme)

export const planAttendu = (etat: EtatSeance) => etat.v === 4 ? planPossible4(etat) : planPossible(etat)

export async function jouerTour(etat: EtatSeance, dilemme: Dilemme, message: string) {
  const r = etat.v === 4
    ? await tour4(anthropic(), config4(), dilemme, etat, message)
    : await tour(anthropic(), config(), dilemme, etat, message, { derniersRecours: DERNIERS_RECOURS })
  return { etat: r.etat as EtatSeance, reponse: r.reponse, termine: !!r.etat.fin, fin: r.etat.fin, plan: planAttendu(r.etat) }
}

export const planDe = (etat: EtatSeance, dilemme: Dilemme): Promise<PlanV3 | null> =>
  etat.v === 4 ? genererPlan4(anthropic(), config4(), dilemme, etat) : genererPlan(anthropic(), config(), dilemme, etat)

/** Les messages à réafficher quand une séance est reprise. */
export const messagesDe = (etat: EtatSeance) => etat.transcript.map(l => ({ role: l.role === 'eleve' ? 'user' as const : 'assistant' as const, content: l.texte }))
