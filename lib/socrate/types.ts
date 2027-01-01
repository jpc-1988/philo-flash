// Types du moteur de dialogue de Socrate v3 (voir docs/specification-socrate-v3.md).

export type Etape = 'p1' | 'p2_objection' | 'p2_qualification' | 'p3' | 'p3_echo' | 'metacog' | 'fini'
export type Partie = 'p1' | 'p2' | 'p3'
export type Fin = 'normale' | 'recadrage' | 'garde_fou' | 'detresse'
export type Qualification = 'fausse' | 'incomplete'

export type Dilemme = { id: number; notion: string; texte: string }

export type Ligne = {
  role: 'eleve' | 'socrate'
  texte: string
  etape: Etape
  /** pour Socrate : carte ou texte fixe utilisé ; pour l'élève : étiquette du classifieur */
  code?: string
  auteur?: string | null
}

export type AuteurRencontre = { nom: string; phrase: string; etape: Etape }

export type Etat = {
  v: 3
  userId: string
  dilemmeId: number
  etape: Etape
  transcript: Ligne[]
  nEleve: number
  messagesEtape: number
  p1: string | null
  objection: string | null
  qualification: Qualification | null
  qualificationParDefaut: boolean
  finale: string | null
  nuance: string | null
  declic: string | null
  /** échelon d'aide atteint par partie (0 = aucun) */
  echelon: Record<Partie, number>
  /** texte proposé au dernier recours, par partie (la partie sera marquée « proposée ») */
  dernierRecours: Partial<Record<Partie, string>>
  /** Proposition de dernier recours que l'élève n'a pas reprise à son compte (la séance avance quand même). */
  refus?: Partial<Record<Partie, boolean>>
  tentatives: Record<string, number>
  recadrages: number
  /** message d'attention (souffrance sans danger) déjà donné dans la séance */
  attentionDonnee?: boolean
  relanceMetacog: number
  renversementsP3: number
  qualifRelances: number
  auteurs: AuteurRencontre[]
  /** une ligne par réponse de Socrate qui a échoué aux contrôles même après régénération */
  defauts: string[]
  fin: Fin | null
}

export type Classement = {
  etiquette: string
  extrait: string
  detresse: boolean
  souffrance: boolean
  /** Ce que le modèle a dit avant le filet par mots-clés (mesure du banc). */
  modele?: { detresse: boolean; souffrance: boolean }
  /** Le classifieur n'a pas répondu : seuls les mots repérés par le code ont lu ce message. */
  panne?: boolean
  met_p1_en_difficulte: boolean
  question_tuteur: boolean
  reprend_p1: boolean
  repond_objection: boolean
  coherent_qualification: boolean
}

/** Trace d'un appel au modèle, pour le banc de simulation et la mesure des coûts. */
export type Appel = {
  role: 'classifieur' | 'socrate' | 'echo' | 'eclaircir' | 'dernier_recours' | 'plan' | 'relecture_plan' | 'relecture_these' | 'orthographe' | 'eleve' | 'juge'
  model: string
  input: number
  output: number
  thinking: number
  cacheRead: number
  cacheWrite: number
  ms: number
  stop: string | null
}

export type TraceTour = {
  etapeAvant: Etape
  etapeApres: Etape
  classement: Classement | null
  action: string
  essais: number
  defauts: string[][]
  appels: Appel[]
}
