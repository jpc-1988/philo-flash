// Accès au modèle : configuration par rôle, appels texte et JSON (sorties structurées), mesure des tokens et du coût.
import type Anthropic from '@anthropic-ai/sdk'
import type { Appel } from './types'

/** Ce dont le moteur a besoin d'un client : le client Anthropic convient, le banc peut fournir un faux client (--dry). */
export type LLM = { messages: { create(p: Anthropic.MessageCreateParamsNonStreaming): Promise<Anthropic.Message> } }

export type Effort = 'low' | 'medium' | 'high' | 'xhigh' | 'max'
export type RoleConfig = { model: string; effort: Effort | null; maxTokens: number; sansReflexion?: boolean }
/** Leviers de réduction du coût, chacun désactivable (variable COUT_LEVIERS, ex. « 2,3,4,6 » ; vide = aucun).
 *  2 contexteEcho : le modèle d'écho reçoit le dilemme, les phrases enregistrées et le dernier échange, pas tout l'historique.
 *  3 echoSansReflexion : réflexion coupée pour l'écho (Sonnet 5.5 : thinking between_tools).
 *  4 eclaircirLeger : l'éclaircissement passe par Haiku, sauf si un auteur est en jeu (alors le modèle d'écho).
 *  6 classifieurLeger : réflexion du classifieur coupée hors étapes 2 (objection) et 3. */
export type Leviers = { contexteEcho: boolean; echoSansReflexion: boolean; eclaircirLeger: boolean; classifieurLeger: boolean }
export type Config = { socrate: RoleConfig; echo: RoleConfig; classifieur: RoleConfig; plan: RoleConfig; leviers: Leviers; /** Relecture du plan avant affichage (PLAN_RELECTURE=0 pour la couper). */ relecturePlan?: boolean }

export function leviersDepuis(v: string | undefined): Leviers {
  const n = new Set((v ?? '').split(/[ ,]+/).filter(Boolean))
  return { contexteEcho: n.has('2'), echoSansReflexion: n.has('3'), eclaircirLeger: n.has('4'), classifieurLeger: n.has('6') }
}
export const decrireLeviers = (l: Leviers) => [l.contexteEcho && '2', l.echoSansReflexion && '3', l.eclaircirLeger && '4', l.classifieurLeger && '6'].filter(Boolean).join(',') || 'aucun'

const effort = (v: string | undefined, d: Effort | null): Effort | null =>
  v === 'none' ? null : (['low', 'medium', 'high', 'xhigh', 'max'] as const).find(e => e === v) ?? d

/** Configuration par défaut (production) : tout sur Claude Haiku 5.5. Variables d'environnement pour comparer. */
export function configDepuisEnv(env: Record<string, string | undefined> = process.env): Config {
  const leviers = leviersDepuis(env.COUT_LEVIERS)
  return {
    leviers,
    relecturePlan: env.PLAN_RELECTURE !== '0',
    socrate: { model: env.SOCRATE_MODEL || 'claude-haiku-5-5', effort: effort(env.SOCRATE_EFFORT, 'medium'), maxTokens: 4000 },
    // Messages où un auteur peut ou doit apparaître (écho en P2/P3, aides qui donnent une thèse comme matière) :
    // confiés à un modèle plus sûr sur les thèses (vérification du pilote 1 : 5 attributions fausses sur 36 avec Haiku 5.5).
    echo: { model: env.ECHO_MODEL || 'claude-sonnet-5-5', effort: effort(env.ECHO_EFFORT, 'low'), maxTokens: 4000, sansReflexion: leviers.echoSansReflexion },
    classifieur: { model: env.CLASSIFIER_MODEL || 'claude-haiku-5-5', effort: effort(env.CLASSIFIER_EFFORT, 'low'), maxTokens: 3000 },
    plan: { model: env.PLAN_MODEL || 'claude-haiku-5-5', effort: effort(env.PLAN_EFFORT, 'medium'), maxTokens: 12000 },
  }
}

// Modèles qui acceptent `effort` et les messages système en cours de conversation.
const RECENT = /(haiku-5|sonnet-5|opus-5|opus-4-[678]|fable|mythos)/
export const accepteEffort = (model: string) => RECENT.test(model) || /(sonnet|opus)-4-6/.test(model)
export const accepteSystemeEnCours = (model: string) => /(haiku-5|sonnet-5-5|opus-5|opus-4-8|fable|mythos)/.test(model)

/** Prix en $ par million de tokens (entrée, sortie), tarifs publics de l'API Anthropic au 2026-11 (lecture du cache vérifiée le 2027-01-01) ; à revérifier avant un budget. */
const PRIX: [RegExp, number, number][] = [
  [/haiku-5-5/, 0.10, 0.50], [/haiku-4-5/, 1, 5], [/sonnet-5/, 2, 10], [/sonnet-4/, 3, 15],
  [/opus-5-[56]/, 4, 20], [/opus/, 5, 25], [/fable-5-2/, 8, 40], [/fable/, 10, 50],
]
export function cout(a: Appel): number {
  // Modèle absent de la table : le tarif le plus cher, pour que le plafond de dépense ne devienne jamais aveugle.
  const [, i, o] = PRIX.find(([r]) => r.test(a.model)) ?? [null, 10, 50]
  return (a.input * i + a.cacheWrite * i * 1.25 + a.cacheRead * i * (/(opus|sonnet)-5-[56]/.test(a.model) ? 0.05 : 0.1) + a.output * o) / 1e6
}

export type Journal = (a: Appel) => void

export function trace(role: Appel['role'], model: string, r: Anthropic.Message, t0: number): Appel {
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
  // Réflexion coupée : Sonnet 5.5 refuse « disabled » et prend « between_tools » ; les autres modèles prennent « disabled ».
  const thinking: Anthropic.ThinkingConfigParam | undefined = !cfg.sansReflexion ? undefined
    : /sonnet-5-5/.test(cfg.model) ? { type: 'between_tools' } : { type: 'disabled' }
  return {
    model: cfg.model, max_tokens: cfg.maxTokens,
    ...(thinking ? { thinking } : {}),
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

/** Tous les noms de champs d'un schéma, à toutes les profondeurs. */
const champs = (s: unknown): string[] => !s || typeof s !== 'object' ? []
  : Object.entries(s).flatMap(([k, v]) => k === 'properties' && v ? [...Object.keys(v), ...Object.values(v).flatMap(champs)] : champs(v))

/** Le modèle a-t-il écrit la suite de sa sortie À L'INTÉRIEUR d'un texte (« …n'agit.]]}, {"nom":"Hume","these":… ») ? Le JSON reste valide,
 *  mais l'élève lirait du code et les champs avalés manquent ailleurs. Repéré par un nom de champ du schéma, entre guillemets, après « { » ou « , ». */
export function structureAvalee(x: unknown, schema: object): boolean {
  const cles = new RegExp(`[{,]\\s*\\\\?"(?:${champs(schema).join('|')})\\\\?"\\s*:`)
  // Le modèle s'est emballé (essai du 1er janvier 2027) : « Compare.|Conclus.|Fin.|Fin.|Fin. », ou un crochet jamais refermé en fin de texte.
  const emballe = (t: string) => /[.!?]\s*\|/.test(t) || /(?:^|[\s|])(\S+)(?:[\s|]+\1){3}/.test(t) || /\n\s*\[[^\]]*$/.test(t)
  const voir = (v: unknown): boolean => typeof v === 'string' ? cles.test(v) || emballe(v) : !!v && typeof v === 'object' && Object.values(v).some(voir)
  return voir(x)
}

export async function appelJSON<T>(llm: LLM, role: Appel['role'], cfg: RoleConfig, system: string, contenu: Anthropic.MessageParam['content'], schema: object, journal?: Journal): Promise<T | null> {
  // Plan dont la structure a été avalée par un texte : redemandé une fois. Encore avalée, il est refusé (l'élève peut réessayer) plutôt qu'enregistré abîmé.
  for (let essai = 1; ; essai++) {
    const t0 = Date.now()
    const r = await llm.messages.create(params(cfg, system, [{ role: 'user', content: contenu }], schema))
    journal?.(trace(role, cfg.model, r, t0))
    if (r.stop_reason === 'refusal' || r.stop_reason === 'max_tokens' || (r.stop_reason as string) === 'schema_enforcement_failed') return null
    let x: T
    try { x = JSON.parse(texteDe(r)) as T } catch { return null }
    if (role !== 'plan' || !structureAvalee(x, schema)) return x
    console.warn(`plan : structure avalée par un texte (essai ${essai})`) // sans le détail : il cite l'élève
    if (essai === 2) return null
  }
}

/** Schéma strict pour les sorties structurées : additionalProperties false et tous les champs requis. */
export function schemaStrict(properties: Record<string, object>): object {
  return { type: 'object', properties, required: Object.keys(properties), additionalProperties: false }
}
