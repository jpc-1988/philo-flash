// État de séance transporté par le navigateur sous forme de jeton signé (HMAC-SHA256) :
// le navigateur ne peut ni réécrire l'historique ni forcer une étape. Spécification §5.
import { createHash, createHmac, timingSafeEqual } from 'crypto'
import type { Etat } from './types'
import type { Etat4 } from '../socrate4/types'

export type EtatSeance = Etat | Etat4

function cle(): Buffer {
  const s = process.env.SOCRATE_STATE_SECRET
  if (s) return Buffer.from(s)
  const k = process.env.ANTHROPIC_API_KEY
  if (!k) throw new Error('SOCRATE_STATE_SECRET ou ANTHROPIC_API_KEY requis pour signer la séance')
  // « philo-flash » est l’ancien nom du site : à garder, le changer rendrait illisibles les conversations en cours.
  return createHash('sha256').update(`philo-flash:etat:${k}`).digest()
}

const b64 = (b: Buffer) => b.toString('base64url')

export function signer(etat: EtatSeance): string {
  const corps = b64(Buffer.from(JSON.stringify(etat)))
  return `${corps}.${b64(createHmac('sha256', cle()).update(corps).digest())}`
}

export function verifier(jeton: unknown, userId: string): EtatSeance | null {
  if (typeof jeton !== 'string' || jeton.length > 400_000) return null
  const [corps, sig] = jeton.split('.')
  if (!corps || !sig) return null
  const attendu = createHmac('sha256', cle()).update(corps).digest()
  const recu = Buffer.from(sig, 'base64url')
  if (recu.length !== attendu.length || !timingSafeEqual(recu, attendu)) return null
  try {
    const etat = JSON.parse(Buffer.from(corps, 'base64url').toString()) as EtatSeance
    return (etat.v === 3 || etat.v === 4) && etat.userId === userId ? etat : null
  } catch { return null }
}
