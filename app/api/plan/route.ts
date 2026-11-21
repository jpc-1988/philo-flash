import { anthropic, MODEL, validate } from '@/lib/chat-server'
import { PLAN_SYSTEM_PROMPT } from '@/lib/socrate-prompt'
import { PLAN_SCHEMA } from '@/lib/plan-schema'

export const maxDuration = 60

export async function POST(req: Request) {
  const v = await validate(req, { plan: true })
  if ('error' in v) return v.error

  const transcript = v.messages.map(m => `${m.role === 'user' ? 'ÉLÈVE' : 'SOCRATE'} : ${m.content.replace(/\[\[ETAT:\d\]\]\s*/g, '')}`).join('\n\n')
  try {
    const res = await anthropic().messages.create({
      model: MODEL, max_tokens: 2000, system: PLAN_SYSTEM_PROMPT,
      tools: [{ name: 'rendre_synthese', description: "Rend la synthèse personnalisée de l'élève.", input_schema: PLAN_SCHEMA as any }],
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
