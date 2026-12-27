import Anthropic from '@anthropic-ai/sdk'
import { createHash } from 'crypto'
import dilemmes from '@/data/dilemmes.json'
import derniersRecours from '@/data/derniers-recours.json'
import { createClient } from '@/lib/supabase/server'
import { configDepuisEnv } from '@/lib/socrate/llm'
import type { DerniersRecoursJP } from '@/lib/socrate/engine'
import type { Dilemme } from '@/lib/socrate/types'
import { GRATUITES, type EtatAcces } from '@/lib/offres'
import { admin } from '@/lib/paiement-serveur'
import { getDilemmeduJour } from '@/lib/getDilemmeduJour'

export const MAX_CHARS = 2000
export const DAILY_LIMIT = Number(process.env.DAILY_MESSAGE_LIMIT || 60) // messages élève par compte et par jour

export const anthropic = () => new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, maxRetries: 3 })
export const config = () => configDepuisEnv()
export const DERNIERS_RECOURS = derniersRecours as unknown as DerniersRecoursJP

export const trouverDilemme = (id: unknown): Dilemme | undefined => (dilemmes as Dilemme[]).find(d => d.id === Number(id))

export async function utilisateur() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return { supabase, user }
}

/** Décompte quotidien (1 par message de l'élève). Renvoie une Response d'erreur ou null. */
export async function consommer(supabase: Awaited<ReturnType<typeof createClient>>): Promise<Response | null> {
  const { data: allowed, error } = await supabase.rpc('consume_message', { p_limit: DAILY_LIMIT })
  if (error) { console.error('consume_message', error); return new Response('Erreur du service', { status: 500 }) }
  return allowed ? null : new Response('limite_messages', { status: 429 })
}

export async function lireCorps(req: Request): Promise<any> {
  try { return await req.json() } catch { return null }
}

type Supa = Awaited<ReturnType<typeof createClient>>

/** Un dilemme par jour, 3 gratuits puis accès payant (fonction SQL ouvrir_seance). consommer = true au premier message. */
export async function verifierAcces(supabase: Supa, dilemmeId: number, consommer: boolean): Promise<Response | null> {
  const { data, error } = await supabase.rpc('ouvrir_seance', { p_dilemme_id: dilemmeId, p_gratuites: GRATUITES, p_consommer: consommer })
  if (error) { console.error('ouvrir_seance', error); return new Response('Erreur du service', { status: 500 }) }
  return data === 'ok' ? null : new Response(String(data), { status: data === 'paiement' ? 402 : 429 })
}

// ───────── Démo sans compte : le dilemme du jour, plafonné par visiteur et par jour ─────────
export const DEMO_MESSAGES = Number(process.env.DEMO_MESSAGES || 30) // messages par visiteur et par jour (une séance + son plan)
export const DEMO_VISITEURS = Number(process.env.DEMO_VISITEURS || 20) // visiteurs par jour : borne la dépense API de la démo
export const dilemmeDemo = (): Dilemme => getDilemmeduJour()

/** Identifiant de visiteur : empreinte de l'adresse IP (l'adresse elle-même n'est jamais enregistrée). */
export function visiteurDemo(req: Request): string {
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'inconnu'
  const sel = process.env.SOCRATE_STATE_SECRET || process.env.ANTHROPIC_API_KEY || ''
  return createHash('sha256').update(`philo-flash:demo:${sel}:${ip}`).digest('hex')
}

export async function consommerDemo(visiteur: string): Promise<Response | null> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('consommer_demo', { p_cle: visiteur, p_max_messages: DEMO_MESSAGES, p_max_visiteurs: DEMO_VISITEURS })
  if (error) { console.error('consommer_demo', error); return new Response('Erreur du service', { status: 500 }) }
  return data === 'ok' ? null : new Response(`demo_${data}`, { status: 429 })
}

// ───────── Reprise d'une séance interrompue (table seances_en_cours, migration 0005) ─────────
export const jourParis = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date())

export async function garderSeance(supabase: Supa, userId: string, dilemmeId: number, jeton: string) {
  const { error } = await supabase.from('seances_en_cours').upsert({ user_id: userId, dilemme_id: dilemmeId, jour: jourParis(), jeton, updated_at: new Date().toISOString() })
  if (error) console.error('seances_en_cours upsert', error)
}
export async function seanceGardee(supabase: Supa, dilemmeId: number): Promise<string | null> {
  const { data } = await supabase.from('seances_en_cours').select('jeton, dilemme_id, jour').maybeSingle()
  return data && data.dilemme_id === dilemmeId ? data.jeton as string : null // reprise possible les jours suivants
}
export async function oublierSeance(supabase: Supa, userId: string) {
  const { error } = await supabase.from('seances_en_cours').delete().eq('user_id', userId)
  if (error) console.error('seances_en_cours delete', error)
}

/**
 * Après l'arrêt de sécurité (détresse), le dilemme est clos pour que l'accueil en propose un autre, tout de suite.
 * terminee_le reste vide : ce n'est pas « le dilemme du jour ». Rien n'indique la raison de la clôture.
 * Exception : si l'élève n'a plus de dilemme gratuit, on laisse celui-ci ouvert, pour ne pas lui montrer les formules payantes juste après.
 * Écrit avec la clé de service : l'élève ne peut pas clore lui-même un dilemme pour contourner la limite quotidienne.
 */
export async function clorePourArret(supabase: Supa, userId: string, dilemmeId: number) {
  try {
    const { data } = await supabase.rpc('etat_acces', { p_gratuites: GRATUITES })
    const etat = data as EtatAcces | null
    if (!etat || (!etat.acces && etat.gratuites_restantes === 0)) return
    const { error } = await admin().from('seances_jour').update({ terminee: true, terminee_le: null }).eq('user_id', userId).eq('dilemme_id', dilemmeId).eq('terminee', false)
    if (error) throw error
  } catch (e) { console.error('clorePourArret', e) } // l'accueil propose alors de recommencer ce dilemme
}
