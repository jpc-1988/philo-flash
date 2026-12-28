// Plafond de la dépense totale chez Anthropic, tous comptes réunis (table depenses_ia, migration 0009).
// La dépense est calculée d'après les tokens de chaque réponse. Deux filets : ce plafond, puis la limite mensuelle réglée dans la console Anthropic,
// qui couvre ce que le site ne mesure pas (appel interrompu, autre usage de la clé).
import type Anthropic from '@anthropic-ai/sdk'
import { cout, trace } from '@/lib/socrate/llm'
import { alerter } from '@/lib/alertes'
import { admin } from '@/lib/paiement-serveur'

/** Une valeur absente ou illisible garde le défaut : une faute de frappe ne doit pas lever le plafond. 0 ferme Socrate. */
const montant = (v: string | undefined, defaut: number) => { const n = Number(v?.trim().replace(',', '.') || NaN); return Number.isFinite(n) && n >= 0 ? n : defaut }
export const plafonds = (env: Record<string, string | undefined> = process.env) => ({ jour: montant(env.AI_DAILY_BUDGET_USD, 5), mois: montant(env.AI_MONTHLY_BUDGET_USD, 50) })
/** Part du plafond au-delà de laquelle un compte gratuit ou invité n'ouvre plus de dilemme : le reste va aux séances commencées et aux abonnés. */
export const PART_GRATUITS = 0.8

export async function noterDepense(model: string, r: Anthropic.Message) {
  const micros = Math.ceil(cout(trace('socrate', model, r, 0)) * 1e6)
  // Une dépense non notée ne prive pas l'élève de sa réponse ; si la base est en panne, la lecture ci-dessous bloque le message suivant.
  const { error } = await admin().rpc('noter_depense', { p_micros: micros })
  if (error) console.error('noter_depense', error)
}

/** Réponse d'erreur si le plafond du jour ou du mois est atteint, sinon null. part < 1 : seuil abaissé (PART_GRATUITS). */
export async function plafondAtteint(part = 1): Promise<Response | null> {
  const { data, error } = await admin().rpc('depenses')
  if (error || !data) { console.error('depenses', error); return new Response('Erreur du service', { status: 500 }) } // dépense inconnue : on n'appelle pas le modèle
  const p = plafonds()
  const code = data.mois >= p.mois * part * 1e6 ? 'plafond_mois' : data.jour >= p.jour * part * 1e6 ? 'plafond_jour' : null
  if (!code) return null
  await alerter('PLAFOND DE DÉPENSE IA', part < 1 ? `${code}, comptes gratuits seulement` : code)
  return new Response(code, { status: 503 })
}
