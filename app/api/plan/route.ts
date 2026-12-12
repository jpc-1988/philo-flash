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
    if (!plan) return new Response('Plan indisponible', { status: 502 })
    // Sauvegarde côté serveur : le plan est conservé même si l'élève ferme la page pendant la génération.
    const { error } = await supabase.rpc('enregistrer_seance', {
      p_dilemme_id: dilemme.id, p_notion: dilemme.notion, p_dilemme: dilemme.texte,
      p_plan: plan.plan_dissertation, p_exigence_bac: plan.exigence_bac,
      p_pensee_avant: plan.pensee_avant, p_pensee_apres: plan.pensee_apres, p_declic: plan.declic,
      p_point_fort: plan.point_fort, p_point_a_travailler: plan.point_a_travailler, p_fiches: plan.fiches_philosophes,
    })
    if (error) console.error('enregistrer_seance', error)
    return Response.json({ ...plan, sauvegarde: !error })
  } catch (e) {
    console.error('plan error', e)
    return new Response('Erreur du service', { status: 502 })
  }
}
