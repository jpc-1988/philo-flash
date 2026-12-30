// Dépense chez Anthropic (table depenses_ia, migrations 0009 et 0015), calculée d'après les tokens de chaque réponse.
// Règle de JP (2026-12-30) : un abonné n'est jamais bloqué par le site, et une séance commencée se termine toujours. Le site prévient par email
// à chaque palier de dépense du jour, et ne met en pause que les NOUVEAUX dilemmes gratuits ou invités, en cas d'emballement.
// Dernier filet, pour tout le monde : la limite mensuelle réglée dans la console Anthropic.
import type Anthropic from '@anthropic-ai/sdk'
import { cout, trace } from '@/lib/socrate/llm'
import { alerter, prevenir } from '@/lib/alertes'
import { admin } from '@/lib/paiement-serveur'

/** Une valeur absente ou illisible garde le défaut : une faute de frappe ne doit pas lever l'arrêt. */
const montant = (v: string | undefined, defaut: number) => { const n = Number(v?.trim().replace(',', '.') || NaN); return Number.isFinite(n) && n >= 0 ? n : defaut }
/** alerte : palier, tous comptes réunis (0 : pas d'alerte). arretGratuits : dépense des comptes gratuits et invités (0 : aucun nouveau dilemme gratuit). En dollars par jour de Paris. */
export const seuils = (env: Record<string, string | undefined> = process.env) => ({ alerte: montant(env.ALERTE_DEPENSE_USD, 15), arretGratuits: montant(env.ARRET_GRATUITS_USD, 50) })

const dollars = (micros: number) => `${(micros / 1e6).toFixed(2).replace('.', ',')} $`

export async function noterDepense(model: string, r: Anthropic.Message, gratuit: boolean) {
  const micros = Math.ceil(cout(trace('socrate', model, r, 0)) * 1e6)
  // Une dépense non notée ne prive pas l'élève de sa réponse.
  const { data, error } = await admin().rpc('noter_depense', { p_micros: micros, p_gratuit: gratuit })
  if (error || !data) { console.error('noter_depense', error); return }
  const s = seuils(), jour = Number(data.jour), libre = Number(data.gratuit)
  const detail = `Dépense du jour : ${dollars(jour)}, dont ${dollars(libre)} pour les comptes gratuits et invités.`
  const palier = s.alerte && Math.floor(jour / (s.alerte * 1e6))
  if (palier && palier > Math.floor((jour - micros) / (s.alerte * 1e6))) {
    await alerter('DÉPENSE IA DU JOUR', `${palier * s.alerte} $`)
    await prevenir(`PhiloDilemme : ${palier * s.alerte} $ dépensés aujourd'hui`, `${detail}

Rien n'est bloqué. Au-delà de ${s.arretGratuits} $ dans la journée pour les comptes gratuits et invités, seuls leurs nouveaux dilemmes seront mis en pause, jusqu'à minuit (heure de Paris).
Pour relever ce seuil : variable ARRET_GRATUITS_USD dans Vercel, puis redéployer.
À vérifier aussi : la limite mensuelle et le crédit dans la console Anthropic. S'ils sont épuisés, Socrate s'arrête pour tout le monde, abonnés compris.`)
  }
  const arret = s.arretGratuits * 1e6
  if (gratuit && libre >= arret && libre - micros < arret) {
    await alerter('NOUVEAUX DILEMMES GRATUITS EN PAUSE', `${s.arretGratuits} $`)
    await prevenir('PhiloDilemme : nouveaux dilemmes gratuits en pause', `${detail}

Jusqu'à minuit (heure de Paris), un compte gratuit ou invité ne peut plus commencer de dilemme. Les séances commencées et les abonnés continuent.
Pour rouvrir tout de suite : relever ARRET_GRATUITS_USD dans Vercel, puis redéployer.`)
  }
}

/** Avant d'ouvrir un NOUVEAU dilemme sur un compte gratuit ou invité : réponse d'erreur si l'arrêt d'urgence est atteint, sinon null. */
export async function gratuitsEnPause(): Promise<Response | null> {
  const { data, error } = await admin().rpc('depenses')
  if (error || !data) { console.error('depenses', error); return new Response('Erreur du service', { status: 500 }) } // dépense inconnue : pas de nouvelle séance gratuite
  return Number(data.gratuit) >= seuils().arretGratuits * 1e6 ? new Response('pause_gratuits', { status: 503 }) : null
}
