// Un tour de dialogue. Sans jeton : ouvre la séance (texte fixe, aucun appel au modèle).
// Avec jeton + message : classification, carte, contrôles (lib/socrate/engine.ts). Réponse JSON, sans streaming :
// le code doit contrôler la réponse de Socrate avant de l'afficher.
import { anthropic, config, consommer, DERNIERS_RECOURS, lireCorps, MAX_CHARS, trouverDilemme, utilisateur, verifierAcces } from '@/lib/chat-server'
import { nouvelleSeance, planPossible, tour } from '@/lib/socrate/engine'
import { signer, verifier } from '@/lib/socrate/jeton'

export const maxDuration = 60

export async function POST(req: Request) {
  const { supabase, user } = await utilisateur()
  if (!user) return new Response('Non connecté', { status: 401 })
  const body = await lireCorps(req)
  const dilemme = trouverDilemme(body?.dilemmeId)
  if (!dilemme) return new Response('Requête invalide', { status: 400 })

  if (!body.jeton) {
    const ferme = await verifierAcces(supabase, dilemme.id, false)
    if (ferme) return ferme
    const etat = nouvelleSeance(user.id, dilemme)
    return Response.json({ reponse: etat.transcript[0].texte, jeton: signer(etat), termine: false, plan: false })
  }

  const etat = verifier(body.jeton, user.id)
  const message = typeof body.message === 'string' ? body.message.trim() : ''
  if (!etat || etat.dilemmeId !== dilemme.id || !message || message.length > MAX_CHARS) return new Response('Requête invalide', { status: 400 })
  if (etat.fin) return new Response('seance_terminee', { status: 409 })
  if (etat.nEleve === 0) { // la séance compte à partir du premier message de l'élève
    const ferme = await verifierAcces(supabase, dilemme.id, true)
    if (ferme) return ferme
  }
  const refus = await consommer(supabase)
  if (refus) return refus

  try {
    const r = await tour(anthropic(), config(), dilemme, etat, message, { derniersRecours: DERNIERS_RECOURS })
    return Response.json({ reponse: r.reponse, jeton: signer(r.etat), termine: !!r.etat.fin, fin: r.etat.fin, plan: planPossible(r.etat) })
  } catch (e) {
    console.error('chat error', e)
    return new Response('Erreur du service', { status: 502 })
  }
}
