const str = { type: 'string' }
export const PLAN_SCHEMA = {
  type: 'object',
  properties: {
    pensee_avant: str, pensee_apres: str, point_fort: str, point_a_travailler: str, exigence_bac: str,
    plan_dissertation: {
      type: 'object',
      properties: {
        problematique: str,
        parties: {
          type: 'array', minItems: 3, maxItems: 3,
          items: { type: 'object', properties: { titre: str, nature: { type: 'string', enum: ['reponse_simple', 'fausse', 'limites', 'nouvelle_solution', 'amelioration'] }, argument: str, auteur: str }, required: ['titre', 'nature', 'argument', 'auteur'] },
        },
      },
      required: ['problematique', 'parties'],
    },
    fiches_philosophes: {
      type: 'array', minItems: 2, maxItems: 3,
      items: { type: 'object', properties: { nom: str, these_dans_discussion: str, contextualisation: str, comment_utiliser: str }, required: ['nom', 'these_dans_discussion', 'contextualisation', 'comment_utiliser'] },
    },
  },
  required: ['pensee_avant', 'pensee_apres', 'point_fort', 'point_a_travailler', 'exigence_bac', 'plan_dissertation', 'fiches_philosophes'],
}

