import { admin } from '@/lib/paiement-serveur'

export const dynamic = 'force-dynamic'

/** Lu chaque matin par .github/workflows/surveillance.yml. Public, donc sans détail : le nombre d'alertes récentes, et 503 s'il y en a ou si la base ne répond pas. */
export async function GET() {
  const { data, error } = await admin().rpc('alertes_recentes')
  if (error) { console.error('alertes_recentes', error); return new Response('base injoignable', { status: 503 }) }
  return Response.json({ alertes: data }, { status: data ? 503 : 200 })
}
