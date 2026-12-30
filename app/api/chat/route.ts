// Un tour de dialogue. Sans jeton : ouvre la séance (texte fixe, aucun appel au modèle) ou reprend celle du jour.
// Avec jeton + message : un tour de Socrate (lib/seance-serveur.ts). Réponse JSON, sans streaming :
// le code contrôle la réponse de Socrate avant de l'afficher.
import { clorePourArret, compteGratuit, consommer, DAILY_LIMIT, garderSeance, lireCorps, MAX_CHARS, oublierSeance, seanceGardee, trouverDilemme, utilisateur, verifierAcces } from '@/lib/chat-server'
import { signer, verifier } from '@/lib/socrate/jeton'
import { danger } from '@/lib/socrate/detresse'
import { arreterSeance, detresseSeule, dilemmeDe, enAnglais, jouerTour, messagesDe, ouvrirSeance, planAttendu } from '@/lib/seance-serveur'
import { gratuitsEnPause } from '@/lib/depenses'
import { alerter } from '@/lib/alertes'
import { langue } from '@/lib/langue-serveur'
import { dilemmeAnglais } from '@/lib/socrate4/anglais'
import { GRATUITES } from '@/lib/offres'

export const maxDuration = 120

export async function POST(req: Request) {
  const { supabase, user, refus } = await utilisateur()
  if (!user) return refus
  const body = await lireCorps(req)
  const dilemme = trouverDilemme(body?.dilemmeId)
  if (!dilemme) return new Response('Requête invalide', { status: 400 })

  if (!body.jeton) {
    // Séance interrompue (aujourd'hui ou un jour précédent) : on la reprend là où elle s'était arrêtée.
    let garde: string | null
    try { garde = await seanceGardee(supabase, dilemme.id) } catch (e) { console.error('seances_en_cours', e); return new Response('Erreur du service', { status: 500 }) }
    const repris = garde ? verifier(garde, user.id) : null
    if (garde && repris && repris.dilemmeId === dilemme.id && repris.nEleve > 0) {
      return Response.json({ reponse: repris.transcript[repris.transcript.length - 1].texte, messages: messagesDe(repris), jeton: garde, termine: !!repris.fin, fin: repris.fin, plan: planAttendu(repris), reprise: true, ...(enAnglais(repris) ? { dilemme: dilemmeDe(repris, dilemme) } : {}) })
    }
    // Conversation gardée mais illisible (clé de signature changée) : l'élève apprend qu'elle est perdue, et l'incident est noté.
    const perdue = !!garde && !repris
    if (perdue) await alerter('SÉANCE GARDÉE ILLISIBLE : SOCRATE_STATE_SECRET a-t-il changé ?')
    const ferme = await verifierAcces(supabase, dilemme.id, false)
    if (ferme) return ferme
    const { data: droits, error } = await supabase.rpc('etat_acces', { p_gratuites: GRATUITES })
    if (error) { console.error('etat_acces', error); return new Response('Erreur du service', { status: 500 }) }
    // Arrêt d'urgence : seulement ici, à l'ouverture. Un abonné n'est jamais bloqué, une séance commencée va jusqu'au bout.
    const pause = droits?.acces && !droits.invite ? null : await gratuitsEnPause()
    if (pause) return pause
    // Séance en anglais : seulement pour un compte invité (lien remis à un recruteur) qui lit le site en anglais, sur un dilemme traduit.
    const anglais = !!droits?.invite && !!dilemmeAnglais(dilemme.id) && (await langue()) === 'en'
    const etat = ouvrirSeance(user.id, dilemme, anglais)
    return Response.json({ reponse: etat.transcript[0].texte, jeton: signer(etat), termine: false, plan: false, ...(perdue ? { perdue } : {}), ...(enAnglais(etat) ? { dilemme: dilemmeDe(etat, dilemme) } : {}) })
  }

  const etat = verifier(body.jeton, user.id)
  const message = typeof body.message === 'string' ? body.message.trim() : ''
  if (!etat || etat.dilemmeId !== dilemme.id || !message || message.length > MAX_CHARS) return new Response('Requête invalide', { status: 400 })
  if (etat.fin) return new Response('seance_terminee', { status: 409 })
  // La séance compte à partir du premier message de l'élève. L'accès est revérifié à chaque message : sans cela, un jeton gardé
  // d'une séance déjà finie permettait de la reprendre au milieu, hors de la limite d'un dilemme par jour.
  const signal = danger(message)
  const ferme = await verifierAcces(supabase, dilemme.id, true)
  const arret = ferme ?? (signal === 'certain' ? null : await consommer(supabase))
  const gratuit = signal === 'certain' || await compteGratuit(supabase) // sans effet si le danger est certain : aucun appel au modèle
  // Un élève en danger ne reçoit jamais « reviens demain ». Quelle que soit la limite atteinte, Socrate ne répond plus, mais le classifieur
  // de détresse (presque gratuit) lit encore le message. Au-delà de 40 lectures de plus dans la journée, les mots repérés par le code décident seuls.
  if (arret && signal !== 'certain') {
    const lire = !(await consommer(supabase, DAILY_LIMIT + 40))
    if (!(lire ? await detresseSeule(etat, dilemme, message, gratuit) : signal)) return arret
  }

  try {
    const r = arret || signal === 'certain' ? arreterSeance(etat, message) : await jouerTour(etat, dilemme, message, gratuit)
    const jeton = signer(r.etat)
    if (ferme) return Response.json({ reponse: r.reponse, jeton, termine: true, fin: r.fin, plan: false }) // séance non ouverte : rien à clore
    // Gardée tant qu'elle n'est pas finie, ou tant que son plan reste à produire ; effacée sinon.
    let gardee = true
    if (!r.termine || r.plan) gardee = await garderSeance(supabase, user.id, dilemme.id, jeton)
    else await oublierSeance(supabase, user.id)
    if (r.fin === 'detresse') await clorePourArret(supabase, user.id, dilemme.id)
    return Response.json({ reponse: r.reponse, jeton, termine: r.termine, fin: r.fin, plan: r.plan, ...(gardee ? {} : { gardee }) })
  } catch (e) {
    console.error('chat error', e)
    return new Response('Erreur du service', { status: 502 })
  }
}
