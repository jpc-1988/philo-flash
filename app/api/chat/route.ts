import { anthropic, MODEL, validate } from '@/lib/chat-server'
import { SOCRATE_SYSTEM_PROMPT } from '@/lib/socrate-prompt'
import { computeDirective } from '@/lib/socrate-flow'

export const maxDuration = 60

export async function POST(req: Request) {
  const v = await validate(req)
  if ('error' in v) return v.error

  const system = `${SOCRATE_SYSTEM_PROMPT}\n\nCONSIGNE POUR CE MESSAGE\n${computeDirective(v.messages)}\n\nNOTION : ${v.dilemme.notion}\nDILEMME DU JOUR (déjà affiché à l'élève) : ${v.dilemme.texte}`
  try {
    const stream = anthropic().messages.stream({ model: MODEL, max_tokens: 700, system, messages: v.messages })
    const encoder = new TextEncoder()
    return new Response(
      new ReadableStream({
        async start(controller) {
          try {
            for await (const ev of stream) {
              if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta')
                controller.enqueue(encoder.encode(ev.delta.text))
            }
            controller.close()
          } catch (e) { console.error('stream error', e); controller.error(e) }
        },
        cancel() { stream.abort() },
      }),
      { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } }
    )
  } catch (e) {
    console.error('chat error', e)
    return new Response('Erreur du service', { status: 502 })
  }
}
