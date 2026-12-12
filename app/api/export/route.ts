// Droit d'accès et de portabilité : toutes les données de l'élève dans un fichier JSON.
import { utilisateur } from '@/lib/chat-server'

export async function GET() {
  const { supabase, user } = await utilisateur()
  if (!user) return new Response('Non connecté', { status: 401 })
  const [sessions, fiches, formule, seances] = await Promise.all([
    supabase.from('sessions').select('*').order('created_at'),
    supabase.from('fiches_philosophes').select('*').order('created_at'),
    supabase.from('subscriptions').select('status, plan, current_period_end, created_at'),
    supabase.from('seances_jour').select('jour, dilemme_id, terminee'),
  ])
  const corps = { exporte_le: new Date().toISOString(), compte: { email: user.email, cree_le: user.created_at }, plans: sessions.data ?? [], fiches: fiches.data ?? [], formule: formule.data ?? [], seances: seances.data ?? [] }
  return new Response(JSON.stringify(corps, null, 2), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': 'attachment; filename="philo-flash-mes-donnees.json"' } })
}
