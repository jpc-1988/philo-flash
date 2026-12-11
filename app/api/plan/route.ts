import { anthropic, config, consommer, lireCorps, trouverDilemme, utilisateur } from '@/lib/chat-server'
import { planPossible } from '@/lib/socrate/engine'
import { verifier } from '@/lib/socrate/jeton'
import { genererPlan } from '@/lib/socrate/plan'

export const maxDuration = 60

export async function POST(req: Request) {
  const { supabase, user } = await utilisateur()
  if (!user) return new Response('Non connecté', { status: 401 })
  const body = await lireCorps(req)
  const dilemme = trouverDilemme(body?.dilemmeId)
  const etat = verifier(body?.jeton, user.id)
  if (!dilemme || !etat || etat.dilemmeId !== dilemme.id || !planPossible(etat)) return new Response('Requête invalide', { status: 400 })
  const refus = await consommer(supabase) // le plan compte pour un message : évite les régénérations en boucle
  if (refus) return refus
  try {
    const plan = await genererPlan(anthropic(), config(), dilemme, etat)
    return plan ? Response.json(plan) : new Response('Plan indisponible', { status: 502 })
  } catch (e) {
    console.error('plan error', e)
    return new Response('Erreur du service', { status: 502 })
  }
}
