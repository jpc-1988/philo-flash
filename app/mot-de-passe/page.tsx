import { NouveauMotDePasse } from '@/components/NouveauMotDePasse'

// Ouverte par le lien « mot de passe oublié ». Avec ?jeton= (lien de /auth/confirm), rien n'est encore connecté : le jeton sert quand l'élève
// enregistre son nouveau mot de passe. Sans jeton (lien de /auth/callback), il est déjà connecté.
export default async function MotDePassePage({ searchParams }: { searchParams: Promise<{ jeton?: string }> }) {
  return <NouveauMotDePasse jeton={(await searchParams).jeton} />
}
