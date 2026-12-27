import { Connexion, type Motif } from '@/components/Connexion'

const MOTIFS = ['expire', 'mdp', 'acces']

// ?inscription=1 ouvre le formulaire d'inscription ; ?lien=expire|mdp et ?acces=1 expliquent pourquoi on arrive ici.
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ inscription?: string; lien?: string; acces?: string }> }) {
  const { inscription, lien, acces } = await searchParams
  const motif = lien && MOTIFS.includes(lien) ? lien as Motif : acces ? 'acces' : null
  return <Connexion key={`${inscription}-${motif}`} inscription={inscription === '1'} motif={motif} />
}
