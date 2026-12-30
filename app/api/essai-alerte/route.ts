import { createHash, timingSafeEqual } from 'node:crypto'
import { envoyer } from '@/lib/alertes'

const empreinte = (s: string) => createHash('sha256').update(s).digest()

/** Un email d'essai à l'adresse des alertes, pour vérifier la clé Resend. Fermée (404) tant que ESSAI_ALERTE_SECRET n'est pas posée dans Vercel. Rien ne vient de la requête, rien n'est noté. */
export async function POST(req: Request) {
  const secret = process.env.ESSAI_ALERTE_SECRET ?? ''
  if (secret.length < 32 || !timingSafeEqual(empreinte(req.headers.get('authorization') ?? ''), empreinte(`Bearer ${secret}`))) return new Response(null, { status: 404 })
  try {
    await envoyer('PhiloDilemme : essai des alertes', 'Ceci est un essai : les alertes de dépense arrivent bien à cette adresse. Rien à faire.')
    return new Response('envoyé')
  } catch (e) { return new Response(String(e), { status: 502 }) }
}
