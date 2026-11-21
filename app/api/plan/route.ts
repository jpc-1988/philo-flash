import { anthropic, MODEL, validate } from '@/lib/chat-server'
import { PLAN_SYSTEM_PROMPT } from '@/lib/socrate-prompt'

export const maxDuration = 60

const str = { type: 'string' }
const SCHEMA = {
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

export async function POST(req: Request) {
  const v = await validate(req, { plan: true })
  if ('error' in v) return v.error

  const transcript = v.messages.map(m => `${m.role === 'user' ? 'ÉLÈVE' : 'SOCRATE'} : ${m.content.replace(/\[\[ETAT:\d\]\]\s*/g, '')}`).join('\n\n')
  try {
    const res = await anthropic().messages.create({
      model: MODEL, max_tokens: 2000, system: PLAN_SYSTEM_PROMPT,
      tools: [{ name: 'rendre_synthese', description: "Rend la synthèse personnalisée de l'élève.", input_schema: SCHEMA as any }],
      tool_choice: { type: 'tool', name: 'rendre_synthese' },
      messages: [{ role: 'user', content: `Notion : ${v.dilemme.notion}\nDilemme : ${v.dilemme.texte}\n\nConversation :\n\n${transcript}` }],
    })
    const block = res.content.find(b => b.type === 'tool_use')
    if (!block || block.type !== 'tool_use') return new Response('Plan indisponible', { status: 502 })
    return Response.json(block.input)
  } catch (e) {
    console.error('plan error', e)
    return new Response('Erreur du service', { status: 502 })
  }
}
