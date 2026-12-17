// Socrate v4 : dialogue conduit par des principes (et non par des cartes), voir lib/socrate4/principes.ts.
export type Moment = 'premiere_reponse' | 'difficulte' | 'reponse_finale' | 'bilan'
export type Apport = 'aucun' | 'cas_concret' | 'objection' | 'piste_de_reponse' | 'auteur'
export type Fin4 = 'normale' | 'garde_fou' | 'detresse'

export type Ligne4 = { role: 'eleve' | 'socrate'; texte: string; moment?: Moment; apport?: Apport; auteur?: string | null }

export type Etat4 = {
  v: 4
  userId: string
  dilemmeId: number
  transcript: Ligne4[]
  nEleve: number
  /** moment où Socrate situe la séance (déclaré par le modèle à chaque tour) */
  moment: Moment
  /** phrase d'attention (souffrance sans danger) déjà donnée */
  attentionDonnee?: boolean
  fin: Fin4 | null
  /** séance en anglais (compte invité, dilemme traduit) ; absent = français */
  langue?: 'en'
}
