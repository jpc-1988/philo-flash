// Plan de la démo : généré comme pour un élève, mais jamais enregistré (pas de compte).
import { anthropic, config, consommerDemo, dilemmeDemo, lireCorps, visiteurDemo } from '@/lib/chat-server'
import { planPossible } from '@/lib/socrate/engine'
import { verifier } from '@/lib/socrate/jeton'
import { genererPlan } from '@/lib/socrate/plan'

export const maxDuration = 60

export async function POST(req: Request) {
  const visiteur = visiteurDemo(req)
  const dilemme = dilemmeDemo()
  const body = await lireCorps(req)
  const etat = verifier(body?.jeton, `demo:${visiteur}`)
  if (!etat || etat.dilemmeId !== dilemme.id || !planPossible(etat)) return new Response('Requête invalide', { status: 400 })
  const refus = await consommerDemo(visiteur)
  if (refus) return refus
  try {
    const plan = await genererPlan(anthropic(), config(), dilemme, etat)
    return plan ? Response.json({ ...plan, sauvegarde: false }) : new Response('Plan indisponible', { status: 502 })
  } catch (e) {
    console.error('demo plan error', e)
    return new Response('Erreur du service', { status: 502 })
  }
}
