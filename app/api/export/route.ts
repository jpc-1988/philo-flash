// Droit d'accès et de portabilité : toutes les données de l'élève dans un fichier JSON.
import { utilisateur } from '@/lib/chat-server'

export async function GET() {
  const { supabase, user } = await utilisateur()
  if (!user) return new Response('Non connecté', { status: 401 })
  const [sessions, fiches, formule, seances, enCours, messages, empreinte] = await Promise.all([
    supabase.from('sessions').select('*').order('created_at'),
    supabase.from('fiches_philosophes').select('*').order('created_at'),
    supabase.from('subscriptions').select('status, plan, current_period_end, created_at'),
    supabase.from('seances_jour').select('jour, dilemme_id, terminee, terminee_le'),
    supabase.from('seances_en_cours').select('jour, dilemme_id, jeton'),
    supabase.from('daily_usage').select('day, count').order('day'),
    supabase.rpc('mon_empreinte'),
  ])
  // Un export incomplet ne doit pas passer pour complet.
  const echec = [sessions, fiches, formule, seances, enCours, messages, empreinte].find(r => r.error)
  if (echec) { console.error('export', echec.error); return new Response('Erreur du service', { status: 500 }) }
  const corps = { exporte_le: new Date().toISOString(), compte: { email: user.email, cree_le: user.created_at }, plans: sessions.data ?? [], fiches: fiches.data ?? [], formule: formule.data ?? [], seances: seances.data ?? [], messages_par_jour: messages.data ?? [], offre_gratuite: empreinte.data ?? null,
    // séance en cours : la conversation est dans le jeton (première partie, encodée en base64url)
    seance_en_cours: (enCours.data ?? []).map(s => ({ jour: s.jour, dilemme_id: s.dilemme_id, conversation: (() => { try { return JSON.parse(Buffer.from(String(s.jeton).split('.')[0], 'base64url').toString()).transcript } catch { return null } })() })) }
  return new Response(JSON.stringify(corps, null, 2), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': 'attachment; filename="philo-flash-mes-donnees.json"' } })
}
