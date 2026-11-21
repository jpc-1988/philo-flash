import Anthropic from '@anthropic-ai/sdk'
import dilemmes from '@/data/dilemmes.json'
import { createClient } from '@/lib/supabase/server'

export const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-6'
export const MAX_USER_MESSAGES = 12   // plafond par conversation (protège ta clé API)
export const MAX_CHARS = 2000
export const DAILY_LIMIT = Number(process.env.DAILY_MESSAGE_LIMIT || 40) // messages par compte et par jour

export const anthropic = () => new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export type Msg = { role: 'user' | 'assistant'; content: string }

export async function validate(req: Request, opts: { plan?: boolean } = {}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: new Response('Non connecté', { status: 401 }) }

  let body: any
  try { body = await req.json() } catch { return { error: new Response('Requête invalide', { status: 400 }) } }

  const dilemme = (dilemmes as { id: number; notion: string; texte: string }[]).find(d => d.id === Number(body?.dilemmeId))
  const messages: Msg[] = Array.isArray(body?.messages) ? body.messages : []
  const ok =
    dilemme && messages.length > 0 && messages.length <= MAX_USER_MESSAGES * 2 &&
    messages.every(m => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.length > 0 && m.content.length <= MAX_CHARS * 4) &&
    messages[0].role === 'user' && messages[messages.length - 1].role === (opts.plan ? 'assistant' : 'user') &&
    messages.filter(m => m.role === 'user').every(m => m.content.length <= MAX_CHARS)
  if (!ok) return { error: new Response('Requête invalide', { status: 400 }) }
  if (messages.filter(m => m.role === 'user').length > MAX_USER_MESSAGES)
    return { error: new Response('limite_messages', { status: 429 }) }
  const { data: allowed, error: rpcErr } = await supabase.rpc('consume_message', { p_limit: DAILY_LIMIT })
  if (rpcErr) { console.error('consume_message', rpcErr); return { error: new Response('Erreur du service', { status: 500 }) } }
  if (!allowed) return { error: new Response('limite_jour', { status: 429 }) }
  return { user, dilemme: dilemme!, messages }
}
