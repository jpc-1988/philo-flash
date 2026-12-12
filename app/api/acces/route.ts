import { utilisateur } from '@/lib/chat-server'
import { GRATUITES } from '@/lib/offres'

export async function GET() {
  const { supabase, user } = await utilisateur()
  if (!user) return new Response('Non connecté', { status: 401 })
  const { data, error } = await supabase.rpc('etat_acces', { p_gratuites: GRATUITES })
  if (error) { console.error('etat_acces', error); return new Response('Erreur du service', { status: 500 }) }
  return Response.json(data)
}
