// Démo sans compte : même moteur que /api/chat, sur le dilemme du jour, plafonnée par visiteur et par jour.
import { anthropic, config, consommerDemo, DERNIERS_RECOURS, dilemmeDemo, lireCorps, MAX_CHARS, visiteurDemo } from '@/lib/chat-server'
import { nouvelleSeance, planPossible, tour } from '@/lib/socrate/engine'
import { signer, verifier } from '@/lib/socrate/jeton'

export const maxDuration = 60

export async function POST(req: Request) {
  const visiteur = visiteurDemo(req)
  const userId = `demo:${visiteur}`
  const dilemme = dilemmeDemo()
  const body = await lireCorps(req)

  if (!body?.jeton) {
    const etat = nouvelleSeance(userId, dilemme)
    return Response.json({ reponse: etat.transcript[0].texte, jeton: signer(etat), termine: false, plan: false })
  }
  const etat = verifier(body.jeton, userId)
  const message = typeof body.message === 'string' ? body.message.trim() : ''
  // Le dilemme du jour change à minuit (UTC) : une séance commencée avant ne peut plus continuer.
  if (!etat || etat.dilemmeId !== dilemme.id || !message || message.length > MAX_CHARS) return new Response('Requête invalide', { status: 400 })
  if (etat.fin) return new Response('seance_terminee', { status: 409 })
  const refus = await consommerDemo(visiteur)
  if (refus) return refus
  try {
    const r = await tour(anthropic(), config(), dilemme, etat, message, { derniersRecours: DERNIERS_RECOURS })
    return Response.json({ reponse: r.reponse, jeton: signer(r.etat), termine: !!r.etat.fin, fin: r.etat.fin, plan: planPossible(r.etat) })
  } catch (e) {
    console.error('demo chat error', e)
    return new Response('Erreur du service', { status: 502 })
  }
}
