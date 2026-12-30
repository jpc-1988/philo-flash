// Offres de PhiloDilemme. Tout ce qui touche aux prix et aux limites est ici.
// Vente réelle : variable NEXT_PUBLIC_PAIEMENT_REEL=1 dans Vercel, puis redéploiement (la valeur est figée à la construction).
// Absente : mode test, personne n'est débité. Le serveur refuse la clé Stripe qui ne correspond pas au mode (lib/paiement-serveur.ts) :
// ce que les pages annoncent et ce que Stripe fait ne peuvent pas diverger.
export const PAIEMENT_REEL = process.env.NEXT_PUBLIC_PAIEMENT_REEL === '1'
export const GRATUITES = Number(process.env.FREE_DILEMMAS || 3) // dilemmes gratuits par adresse email, au total
export const NB_DILEMMES = 100 // dit aux acheteurs ; vérifié contre data/dilemmes.json (tests/dilemmes.test.ts)

import type { Langue } from './langue'

type Textes = { nom: string; periode: string; resume: string; details: string[] }
export type IdOffre = 'mensuel' | 'pack'
export type Offre = Textes & { id: IdOffre; prix: string; centimes: number; en: Textes }

// PRIX. Tout se règle ici, et nulle part ailleurs : les pages, les conditions de vente et le montant débité lisent ce tableau.
// Chaque formule a un ou plusieurs paliers { du: 'MM-JJ', centimes }. Le palier en vigueur est le dernier dont la date est
// passée, à minuit heure de Paris. L'année de vente commence le 16 juillet, lendemain de la fin du pack : le premier palier
// doit donc être celui du 16 juillet. Pour changer un prix ou une date, modifier une ligne ; pour ajouter une étape, ajouter une ligne.
export const DEBUT_ANNEE = '07-16'
export const PALIERS: Record<IdOffre, { du: string; centimes: number }[]> = {
  mensuel: [{ du: DEBUT_ANNEE, centimes: 499 }],
  pack: [
    { du: DEBUT_ANNEE, centimes: 2499 },
    { du: '02-01', centimes: 1999 },
    { du: '04-01', centimes: 1499 },
  ],
}

const jourParis = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', month: '2-digit', day: '2-digit' }).format(d) // 'MM-JJ'
// Rang d'un jour dans l'année de vente (16 juillet = le plus petit) : les dates d'avant le 16 juillet passent après celles d'après.
const rang = (mmjj: string) => (mmjj >= DEBUT_ANNEE ? '0' : '1') + mmjj
/** Prix en vigueur d'une formule, en centimes, à l'instant donné (heure de Paris). */
export function centimesDe(id: IdOffre, maintenant = new Date()): number {
  const jour = rang(jourParis(maintenant))
  const passes = PALIERS[id].filter(p => rang(p.du) <= jour).sort((a, b) => rang(a.du).localeCompare(rang(b.du)))
  return (passes.at(-1) ?? PALIERS[id][0]).centimes
}
/** « 4,99 € », ou « €4.99 » en anglais */
export const euros = (centimes: number, l: Langue = 'fr') => l === 'en' ? `€${(centimes / 100).toFixed(2)}` : `${(centimes / 100).toFixed(2).replace('.', ',')} €`
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
/** Les paliers d'une formule en toutes lettres, pour les conditions de vente : « 24,99 € du 16 juillet au 31 janvier, puis … ». */
export function paliersEnClair(id: IdOffre): string {
  const p = [...PALIERS[id]].sort((a, b) => rang(a.du).localeCompare(rang(b.du)))
  if (p.length === 1) return euros(p[0].centimes)
  const date = (mmjj: string) => { const [m, j] = mmjj.split('-').map(Number); return `${j === 1 ? '1er' : j} ${MOIS[m - 1]}` }
  return p.map((x, i) => `${euros(x.centimes)} à partir du ${date(x.du)}`).join(', ')
}

/** Fin du pack : le 15 juillet qui suit, 23 h 59 à Paris (UTC+2 en été). */
export function finPack(maintenant = new Date()): string {
  const fin = (annee: number) => new Date(Date.UTC(annee, 6, 15, 21, 59, 59))
  const f = fin(maintenant.getUTCFullYear())
  return (f > maintenant ? f : fin(maintenant.getUTCFullYear() + 1)).toISOString()
}

const TEXTES: (Textes & { id: IdOffre; en: Textes })[] = [
  {
    id: 'mensuel', nom: 'Mensuel', periode: 'par mois',
    resume: 'Un dilemme par jour avec Socrate, sans engagement.',
    details: ['Un dilemme par jour', 'Tous tes plans et tes fiches sauvegardés', 'Résiliable en un clic, à tout moment'],
    en: { nom: 'Monthly', periode: 'per month', resume: 'One dilemma a day with Socrate, no commitment.', details: ['One dilemma a day', 'All your outlines and author notes saved', 'Cancel in one click, at any time'] },
  },
  {
    id: 'pack', nom: "Jusqu'au bac", periode: 'en une fois',
    resume: "Un seul paiement, accès jusqu'au 15 juillet. Rien à résilier.",
    details: ['Un dilemme par jour', 'Tous tes plans et tes fiches sauvegardés', "Accès jusqu'au 15 juillet, oral de rattrapage compris"],
    en: { nom: 'Until the exam', periode: 'one payment', resume: 'A single payment, access until 15 July. Nothing to cancel.', details: ['One dilemma a day', 'All your outlines and author notes saved', 'Access until 15 July, resit oral included'] },
  },
]
/** Les formules avec leur prix en vigueur à l'instant donné. */
export const offres = (maintenant = new Date()): Offre[] =>
  TEXTES.map(o => { const centimes = centimesDe(o.id, maintenant); return { ...o, centimes, prix: euros(centimes) } })
/** Les textes d'une offre dans la langue demandée. */
export const textesOffre = (o: Textes & { en: Textes }, l: Langue): Textes => (l === 'en' ? o.en : o)
export const trouverOffre = (id: unknown, maintenant = new Date()) => offres(maintenant).find(o => o.id === id)

export type EtatAcces = {
  acces: boolean
  invite?: boolean // compte de démonstration ouvert par un lien d'invitation
  gratuites_restantes: number
  adresse_deja_servie?: boolean // dilemmes gratuits déjà pris par un autre compte de la même adresse
  aujourdhui: { dilemme_id: number; terminee: boolean } | null // dilemme en cours (même commencé un autre jour), sinon celui terminé aujourd'hui
  faits?: number[] // dilemmes déjà terminés
  formule: { plan: string | null; status: string | null; fin: string | null } | null
}
