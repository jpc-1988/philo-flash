// Offres de Philo Flash. Tout ce qui touche aux prix et aux limites est ici.
// PAIEMENT_REEL = false : mode test, personne n'est débité. Le serveur refuse alors toute clé Stripe réelle (lib/paiement-serveur.ts).
export const PAIEMENT_REEL = false
export const GRATUITES = Number(process.env.FREE_DILEMMAS || 3) // dilemmes gratuits par compte, au total

export type Offre = { id: 'mensuel' | 'pack'; nom: string; prix: string; centimes: number; periode: string; resume: string; details: string[] }

export const OFFRES: Offre[] = [
  {
    id: 'mensuel', nom: 'Mensuel', prix: '2,99 €', centimes: 299, periode: 'par mois',
    resume: 'Un dilemme par jour avec Socrate, sans engagement.',
    details: ['Un dilemme par jour', 'Tous tes plans et tes fiches sauvegardés', 'Résiliable en un clic, à tout moment'],
  },
  {
    id: 'pack', nom: "Jusqu'au bac", prix: '19,99 €', centimes: 1999, periode: 'en une fois',
    resume: "Un seul paiement, accès jusqu'au 15 juillet. Rien à résilier.",
    details: ['Un dilemme par jour', 'Tous tes plans et tes fiches sauvegardés', "Accès jusqu'au 15 juillet, oral de rattrapage compris"],
  },
]
export const trouverOffre = (id: unknown) => OFFRES.find(o => o.id === id)

export type EtatAcces = {
  acces: boolean
  invite?: boolean // compte de démonstration ouvert par un lien d'invitation
  gratuites_restantes: number
  aujourdhui: { dilemme_id: number; terminee: boolean } | null // dilemme en cours (même commencé un autre jour), sinon celui terminé aujourd'hui
  faits?: number[] // dilemmes déjà terminés
  formule: { plan: string | null; status: string | null; fin: string | null } | null
}
