import { NouveauMotDePasse } from '@/components/NouveauMotDePasse'

// Ouverte par le lien « mot de passe oublié » : /auth/confirm (ou /auth/callback) a déjà connecté l'élève.
export default function MotDePassePage() { return <NouveauMotDePasse /> }
