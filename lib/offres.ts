// Offres de Philo Flash. Tout ce qui touche aux prix et aux limites est ici.
// PAIEMENT_REEL = false : mode test, personne n'est débité. Le serveur refuse alors toute clé Stripe réelle (lib/paiement-serveur.ts).
export const PAIEMENT_REEL = false
export const GRATUITES = Number(process.env.FREE_DILEMMAS || 3) // dilemmes gratuits par adresse email, au total
export const NB_DILEMMES = 100 // dit aux acheteurs ; vérifié contre data/dilemmes.json (tests/dilemmes.test.ts)

import type { Langue } from './langue'

type Textes = { nom: string; periode: string; resume: string; details: string[] }
export type Offre = Textes & { id: 'mensuel' | 'pack'; prix: string; centimes: number; en: Textes }

export const OFFRES: Offre[] = [
  {
    id: 'mensuel', nom: 'Mensuel', prix: '2,99 €', centimes: 299, periode: 'par mois',
    resume: 'Un dilemme par jour avec Socrate, sans engagement.',
    details: ['Un dilemme par jour', 'Tous tes plans et tes fiches sauvegardés', 'Résiliable en un clic, à tout moment'],
    en: { nom: 'Monthly', periode: 'per month', resume: 'One dilemma a day with Socrate, no commitment.', details: ['One dilemma a day', 'All your outlines and author notes saved', 'Cancel in one click, at any time'] },
  },
  {
    id: 'pack', nom: "Jusqu'au bac", prix: '19,99 €', centimes: 1999, periode: 'en une fois',
    resume: "Un seul paiement, accès jusqu'au 15 juillet. Rien à résilier.",
    details: ['Un dilemme par jour', 'Tous tes plans et tes fiches sauvegardés', "Accès jusqu'au 15 juillet, oral de rattrapage compris"],
    en: { nom: 'Until the exam', periode: 'one payment', resume: 'A single payment, access until 15 July. Nothing to cancel.', details: ['One dilemma a day', 'All your outlines and author notes saved', 'Access until 15 July, resit oral included'] },
  },
]
/** Les textes d'une offre dans la langue demandée. */
export const textesOffre = (o: Offre, l: Langue): Textes => (l === 'en' ? o.en : o)
export const trouverOffre = (id: unknown) => OFFRES.find(o => o.id === id)

export type EtatAcces = {
  acces: boolean
  invite?: boolean // compte de démonstration ouvert par un lien d'invitation
  gratuites_restantes: number
  adresse_deja_servie?: boolean // dilemmes gratuits déjà pris par un autre compte de la même adresse
  aujourdhui: { dilemme_id: number; terminee: boolean } | null // dilemme en cours (même commencé un autre jour), sinon celui terminé aujourd'hui
  faits?: number[] // dilemmes déjà terminés
  formule: { plan: string | null; status: string | null; fin: string | null } | null
}
