// Incidents à regarder à la main : dans le journal de Vercel, et dans la table « alertes » (migration 0013), qui les garde.
import { admin } from '@/lib/paiement-serveur'

/** Ne lève jamais d'erreur : une alerte non notée ne doit pas faire échouer un paiement ni une séance. ref : identifiant Stripe ou nom de plafond, aucune donnée d'élève. */
export async function alerter(code: string, ref = '') {
  console.error(code, ref)
  try {
    const { error } = await admin().rpc('noter_alerte', { p_code: code, p_ref: ref })
    if (error) console.error('noter_alerte', error)
  } catch (e) { console.error('noter_alerte', e) }
}

/** Un email à l'adresse des alertes, la seule possible, par l'API de Resend. Lève une erreur si l'envoi échoue. Aucune donnée d'élève. */
export async function envoyer(sujet: string, texte: string) {
  const cle = process.env.RESEND_API_KEY, a = process.env.ALERTE_EMAIL || process.env.NEXT_PUBLIC_CONTACT_EMAIL
  if (!cle || !a) throw new Error('RESEND_API_KEY ou adresse absente')
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', signal: AbortSignal.timeout(5000),
    headers: { Authorization: `Bearer ${cle}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: 'PhiloDilemme <compte@philodilemme.com>', to: [a], subject: sujet, text: texte }),
  })
  if (!r.ok) throw new Error(`Resend ${r.status}`)
}

/** Le même, sans jamais lever d'erreur : si l'envoi échoue, il reste l'alerte notée et la surveillance du matin. */
export async function prevenir(sujet: string, texte: string) {
  try { await envoyer(sujet, texte) } catch (e) { console.error('prevenir', e); await alerter("EMAIL D'ALERTE NON ENVOYÉ") }
}
