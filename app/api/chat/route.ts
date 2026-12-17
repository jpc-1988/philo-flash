// Un tour de dialogue. Sans jeton : ouvre la séance (texte fixe, aucun appel au modèle) ou reprend celle du jour.
// Avec jeton + message : un tour de Socrate (lib/seance-serveur.ts). Réponse JSON, sans streaming :
// le code contrôle la réponse de Socrate avant de l'afficher.
import { consommer, garderSeance, lireCorps, MAX_CHARS, oublierSeance, seanceGardee, trouverDilemme, utilisateur, verifierAcces } from '@/lib/chat-server'
import { signer, verifier } from '@/lib/socrate/jeton'
import { jouerTour, messagesDe, ouvrirSeance, planAttendu } from '@/lib/seance-serveur'

export const maxDuration = 60

export async function POST(req: Request) {
  const { supabase, user } = await utilisateur()
  if (!user) return new Response('Non connecté', { status: 401 })
  const body = await lireCorps(req)
  const dilemme = trouverDilemme(body?.dilemmeId)
  if (!dilemme) return new Response('Requête invalide', { status: 400 })

  if (!body.jeton) {
    // Séance interrompue (aujourd'hui ou un jour précédent) : on la reprend là où elle s'était arrêtée.
    const garde = await seanceGardee(supabase, dilemme.id)
    const repris = garde ? verifier(garde, user.id) : null
    if (garde && repris && repris.dilemmeId === dilemme.id && repris.nEleve > 0) {
      return Response.json({ reponse: repris.transcript[repris.transcript.length - 1].texte, messages: messagesDe(repris), jeton: garde, termine: !!repris.fin, fin: repris.fin, plan: planAttendu(repris), reprise: true })
    }
    const ferme = await verifierAcces(supabase, dilemme.id, false)
    if (ferme) return ferme
    const etat = ouvrirSeance(user.id, dilemme)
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
    const r = await jouerTour(etat, dilemme, message)
    const jeton = signer(r.etat)
    // Gardée tant qu'elle n'est pas finie, ou tant que son plan reste à produire ; effacée sinon.
    if (!r.termine || r.plan) await garderSeance(supabase, user.id, dilemme.id, jeton)
    else await oublierSeance(supabase, user.id)
    return Response.json({ reponse: r.reponse, jeton, termine: r.termine, fin: r.fin, plan: r.plan })
  } catch (e) {
    console.error('chat error', e)
    return new Response('Erreur du service', { status: 502 })
  }
}
