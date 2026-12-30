import { after } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import dilemmes from '@/data/dilemmes.json'
import derniersRecours from '@/data/derniers-recours.json'
import { createClient } from '@/lib/supabase/server'
import { enPanne } from '@/lib/supabase/panne'
import { configDepuisEnv } from '@/lib/socrate/llm'
import type { DerniersRecoursJP } from '@/lib/socrate/engine'
import type { LLM } from '@/lib/socrate/llm'
import type { Dilemme } from '@/lib/socrate/types'
import { GRATUITES, type EtatAcces } from '@/lib/offres'
import { admin } from '@/lib/paiement-serveur'
import { noterDepense } from '@/lib/depenses'

export const MAX_CHARS = 2000
export const DAILY_LIMIT = Number(process.env.DAILY_MESSAGE_LIMIT || 60) // messages élève par compte et par jour

/**
 * Client du modèle, avec un temps total pour toute la requête (réessais compris). Il doit rester sous le maxDuration de la route :
 * au-delà, Vercel coupe la fonction et l'élève perd aussi ce qui était déjà écrit. Ici, l'appel échoue et le code garde sa première version.
 * Chaque réponse est ajoutée à la dépense du jour (lib/depenses.ts) ; gratuit : compte gratuit ou invité, compté à part.
 */
export function anthropic(budgetMs: number, gratuit: boolean): LLM {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, maxRetries: 3 })
  const fin = Date.now() + budgetMs
  return { messages: { create: async p => {
    const reste = fin - Date.now()
    if (reste < 1000) throw new Error('temps de la requête épuisé')
    const appel = (async () => { const r = await client.messages.create(p, { signal: AbortSignal.timeout(reste) }); await noterDepense(p.model, r, gratuit); return r })()
    // Un arrêt de sécurité répond sans attendre Socrate : Vercel garde la fonction ouverte jusqu'à ce que cet appel soit compté.
    try { after(() => appel.catch(() => {})) } catch { /* hors d'une requête : tests */ }
    return appel
  } } }
}
export const config = () => configDepuisEnv()
export const DERNIERS_RECOURS = derniersRecours as unknown as DerniersRecoursJP

export const trouverDilemme = (id: unknown): Dilemme | undefined => (dilemmes as Dilemme[]).find(d => d.id === Number(id))

export async function utilisateur() {
  const supabase = await createClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  // refus : la réponse à donner quand user est null.
  return { supabase, user, refus: enPanne(error) ? new Response('Erreur du service', { status: 503 }) : new Response('Non connecté', { status: 401 }) }
}

/** Décompte quotidien (1 par message de l'élève). Renvoie une Response d'erreur ou null. */
export async function consommer(supabase: Awaited<ReturnType<typeof createClient>>, limite = DAILY_LIMIT): Promise<Response | null> {
  const { data: allowed, error } = await supabase.rpc('consume_message', { p_limit: limite })
  if (error) { console.error('consume_message', error); return new Response('Erreur du service', { status: 500 }) }
  return allowed ? null : new Response('limite_messages', { status: 429 })
}

export async function lireCorps(req: Request): Promise<any> {
  try { return await req.json() } catch { return null }
}

type Supa = Awaited<ReturnType<typeof createClient>>

/** Un dilemme par jour, 3 gratuits puis accès payant (fonction SQL ouvrir_seance). consommer = true quand l'élève écrit : la séance est comptée une seule fois. */
export async function verifierAcces(supabase: Supa, dilemmeId: number, consommer: boolean): Promise<Response | null> {
  const { data, error } = await supabase.rpc('ouvrir_seance', { p_dilemme_id: dilemmeId, p_gratuites: GRATUITES, p_consommer: consommer })
  if (error) { console.error('ouvrir_seance', error); return new Response('Erreur du service', { status: 500 }) }
  if (data === 'deja_fait') {
    // La base répond la même chose pour ce dilemme-ci déjà terminé et pour un autre dilemme terminé aujourd'hui : on dit à l'élève lequel des deux.
    const { data: etat } = await supabase.rpc('etat_acces', { p_gratuites: GRATUITES })
    const faits = (etat as EtatAcces | null)?.faits
    if (faits && !faits.includes(dilemmeId)) return new Response('jour_fait', { status: 429 })
  }
  return data === 'ok' ? null : new Response(String(data), { status: data === 'paiement' ? 402 : 429 })
}

/** Compte sans formule payée : gratuit ou invité. Sert à ranger la dépense ; dans le doute, elle compte comme gratuite. */
export async function compteGratuit(supabase: Supa): Promise<boolean> {
  const { data, error } = await supabase.rpc('etat_acces', { p_gratuites: GRATUITES })
  if (error) console.error('etat_acces', error)
  return !data?.acces || !!data.invite
}

// ───────── Reprise d'une séance interrompue (table seances_en_cours, migration 0005) ─────────
export const jourParis = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date())

/** false si la conversation n'a pas pu être gardée : l'élève est prévenu. */
export async function garderSeance(supabase: Supa, userId: string, dilemmeId: number, jeton: string): Promise<boolean> {
  const { error } = await supabase.from('seances_en_cours').upsert({ user_id: userId, dilemme_id: dilemmeId, jour: jourParis(), jeton, updated_at: new Date().toISOString() })
  if (error) console.error('seances_en_cours upsert', error)
  return !error
}
export async function seanceGardee(supabase: Supa, dilemmeId: number): Promise<string | null> {
  const { data, error } = await supabase.from('seances_en_cours').select('jeton, dilemme_id').maybeSingle()
  if (error) throw error // sinon une nouvelle séance s'ouvrirait, et son premier message effacerait la conversation gardée
  return data && data.dilemme_id === dilemmeId ? data.jeton as string : null // reprise possible les jours suivants
}
/** Vrai si le plan de ce dilemme est déjà enregistré : un vieux jeton rejoué ne doit pas en refaire générer un. */
export async function planDejaFait(supabase: Supa, dilemmeId: number): Promise<boolean> {
  const { data, error } = await supabase.from('seances_jour').select('terminee').eq('dilemme_id', dilemmeId).maybeSingle()
  if (error) console.error('seances_jour', error) // on continue : la limite quotidienne borne quand même le coût
  return data?.terminee === true
}
export async function oublierSeance(supabase: Supa, userId: string) {
  const { error } = await supabase.from('seances_en_cours').delete().eq('user_id', userId)
  if (error) console.error('seances_en_cours delete', error)
}

/**
 * Après l'arrêt de sécurité (détresse), le dilemme est clos pour que l'accueil en propose un autre, tout de suite.
 * terminee_le reste vide : ce n'est pas « le dilemme du jour ». Rien n'indique la raison de la clôture.
 * Exception : si l'élève n'a plus de dilemme gratuit, on laisse celui-ci ouvert, pour ne pas lui montrer les formules payantes juste après.
 * Un élève peut donc obtenir un second dilemme le même jour en écrivant un message de détresse : accepté, chacun compte dans ses dilemmes gratuits.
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
