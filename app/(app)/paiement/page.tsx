import { Commande } from '@/components/Commande'
import { createClient } from '@/lib/supabase/server'
import { GRATUITES, centimesDe, type EtatAcces } from '@/lib/offres'

export const dynamic = 'force-dynamic'

// Le serveur dit au formulaire si un prestataire de paiement est branché (la clé elle-même ne quitte jamais le serveur).
export default async function PaiementPage() {
  const { data, error } = await (await createClient()).rpc('etat_acces', { p_gratuites: GRATUITES })
  if (error) throw error // sinon l'abonné mensuel ne lirait pas que son abonnement s'arrête
  const etat = data as EtatAcces | null
  // Abonné mensuel (actif ou résilié mais encore ouvert) : la commande du pack remplace son abonnement.
  const mensuel = !!etat?.acces && etat.formule?.plan === 'mensuel'
  // Le prix affiché vient du serveur, à l'heure du serveur : le formulaire le renvoie avec la commande, qui est refusée s'il a changé entre-temps.
  const prix = { mensuel: centimesDe('mensuel'), pack: centimesDe('pack') }
  return <Commande stripe={Boolean(process.env.STRIPE_SECRET_KEY)} mensuel={mensuel} actif={!!etat?.acces && !etat.invite} prix={prix} />
}
