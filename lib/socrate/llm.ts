// Accès au modèle : configuration par rôle, appels texte et JSON (sorties structurées), mesure des tokens et du coût.
import type Anthropic from '@anthropic-ai/sdk'
import type { Appel } from './types'

/** Ce dont le moteur a besoin d'un client : le client Anthropic convient, le banc peut fournir un faux client (--dry). */
export type LLM = { messages: { create(p: Anthropic.MessageCreateParamsNonStreaming): Promise<Anthropic.Message> } }

export type Effort = 'low' | 'medium' | 'high' | 'xhigh' | 'max'
export type RoleConfig = { model: string; effort: Effort | null; maxTokens: number }
export type Config = { socrate: RoleConfig; echo: RoleConfig; classifieur: RoleConfig; plan: RoleConfig }

const effort = (v: string | undefined, d: Effort | null): Effort | null =>
  v === 'none' ? null : (['low', 'medium', 'high', 'xhigh', 'max'] as const).find(e => e === v) ?? d

/** Configuration par défaut (production) : tout sur Claude Haiku 5.5. Variables d'environnement pour comparer. */
export function configDepuisEnv(env: Record<string, string | undefined> = process.env): Config {
  return {
    socrate: { model: env.SOCRATE_MODEL || 'claude-haiku-5-5', effort: effort(env.SOCRATE_EFFORT, 'medium'), maxTokens: 4000 },
    // Messages où un auteur peut ou doit apparaître (écho en P2/P3, aides qui donnent une thèse comme matière) :
    // confiés à un modèle plus sûr sur les thèses (vérification du pilote 1 : 5 attributions fausses sur 36 avec Haiku 5.5).
    echo: { model: env.ECHO_MODEL || 'claude-sonnet-5-5', effort: effort(env.ECHO_EFFORT, 'low'), maxTokens: 4000 },
    classifieur: { model: env.CLASSIFIER_MODEL || 'claude-haiku-5-5', effort: effort(env.CLASSIFIER_EFFORT, 'low'), maxTokens: 3000 },
    plan: { model: env.PLAN_MODEL || 'claude-haiku-5-5', effort: effort(env.PLAN_EFFORT, 'medium'), maxTokens: 12000 },
  }
}

// Modèles qui acceptent `effort` et les messages système en cours de conversation.
const RECENT = /(haiku-5|sonnet-5|opus-5|opus-4-[678]|fable|mythos)/
export const accepteEffort = (model: string) => RECENT.test(model) || /(sonnet|opus)-4-6/.test(model)
export const accepteSystemeEnCours = (model: string) => /(haiku-5|sonnet-5-5|opus-5|opus-4-8|fable|mythos)/.test(model)

/** Prix en $ par million de tokens (entrée, sortie), tarifs publics de l'API Anthropic au 2026-11 ; à revérifier avant un budget. */
const PRIX: [RegExp, number, number][] = [
  [/haiku-5-5/, 0.10, 0.50], [/haiku-4-5/, 1, 5], [/sonnet-5/, 2, 10], [/sonnet-4/, 3, 15],
  [/opus-5-5/, 4, 20], [/opus/, 5, 25], [/fable-5-2/, 8, 40], [/fable/, 10, 50],
]
export function cout(a: Appel): number {
  const p = PRIX.find(([r]) => r.test(a.model)); if (!p) return 0
  const [, i, o] = p
  return (a.input * i + a.cacheWrite * i * 1.25 + a.cacheRead * i * 0.1 + a.output * o) / 1e6
}

export type Journal = (a: Appel) => void

function trace(role: Appel['role'], model: string, r: Anthropic.Message, t0: number): Appel {
  const u = r.usage
  return {
    role, model, input: u.input_tokens ?? 0, output: u.output_tokens ?? 0,
    thinking: u.output_tokens_details?.thinking_tokens ?? 0,
    cacheRead: u.cache_read_input_tokens ?? 0, cacheWrite: u.cache_creation_input_tokens ?? 0,
    ms: Date.now() - t0, stop: r.stop_reason ?? null,
  }
}

function params(cfg: RoleConfig, system: string, messages: Anthropic.MessageParam[], format?: object): Anthropic.MessageCreateParamsNonStreaming {
  const output_config: Anthropic.OutputConfig = {}
  if (cfg.effort && accepteEffort(cfg.model)) output_config.effort = cfg.effort
  if (format) output_config.format = { type: 'json_schema', schema: format as Record<string, unknown> }
  return {
    model: cfg.model, max_tokens: cfg.maxTokens,
    system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
    messages,
    ...(Object.keys(output_config).length ? { output_config } : {}),
  }
}

export const texteDe = (r: Anthropic.Message) => r.content.flatMap(b => (b.type === 'text' ? [b.text] : [])).join('').trim()

export async function appelTexte(llm: LLM, role: Appel['role'], cfg: RoleConfig, system: string, messages: Anthropic.MessageParam[], journal?: Journal) {
  const t0 = Date.now()
  const r = await llm.messages.create(params(cfg, system, messages))
  journal?.(trace(role, cfg.model, r, t0))
  return { texte: r.stop_reason === 'refusal' ? '' : texteDe(r), stop: r.stop_reason ?? null }
}

export async function appelJSON<T>(llm: LLM, role: Appel['role'], cfg: RoleConfig, system: string, contenu: string, schema: object, journal?: Journal): Promise<T | null> {
  const t0 = Date.now()
  const r = await llm.messages.create(params(cfg, system, [{ role: 'user', content: contenu }], schema))
  journal?.(trace(role, cfg.model, r, t0))
  if (r.stop_reason === 'refusal' || r.stop_reason === 'max_tokens') return null
  try { return JSON.parse(texteDe(r)) as T } catch { return null }
}

/** Schéma strict pour les sorties structurées : additionalProperties false et tous les champs requis. */
export function schemaStrict(properties: Record<string, object>): object {
  return { type: 'object', properties, required: Object.keys(properties), additionalProperties: false }
}
