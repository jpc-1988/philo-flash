import { Commande } from '@/components/Commande'

export const dynamic = 'force-dynamic'

// Le serveur dit au formulaire si un prestataire de paiement est branché (la clé elle-même ne quitte jamais le serveur).
export default function PaiementPage() { return <Commande stripe={Boolean(process.env.STRIPE_SECRET_KEY)} /> }
