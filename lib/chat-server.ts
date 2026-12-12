import Anthropic from '@anthropic-ai/sdk'
import dilemmes from '@/data/dilemmes.json'
import derniersRecours from '@/data/derniers-recours.json'
import { createClient } from '@/lib/supabase/server'
import { configDepuisEnv } from '@/lib/socrate/llm'
import type { DerniersRecoursJP } from '@/lib/socrate/engine'
import type { Dilemme } from '@/lib/socrate/types'

export const MAX_CHARS = 2000
export const DAILY_LIMIT = Number(process.env.DAILY_MESSAGE_LIMIT || 40) // messages élève par compte et par jour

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
  return allowed ? null : new Response('limite_jour', { status: 429 })
}

export async function lireCorps(req: Request): Promise<any> {
  try { return await req.json() } catch { return null }
}
