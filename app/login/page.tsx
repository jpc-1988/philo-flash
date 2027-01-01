import { Connexion, type Motif } from '@/components/Connexion'
import { traduction } from '@/lib/langue-serveur'

export const generateMetadata = async () => {
  const { t } = await traduction()
  return {
    title: `${t('Connexion', 'Sign in')} — PhiloDilemme`,
    description: t('Connecte-toi à PhiloDilemme ou crée un compte gratuit pour répondre à ton premier dilemme de philosophie.', 'Sign in to PhiloDilemme or create a free account to answer your first philosophy dilemma.'),
  }
}

const MOTIFS = ['expire', 'mdp', 'acces']

// ?inscription=1 ouvre le formulaire d'inscription ; ?lien=expire|mdp et ?acces=1 expliquent pourquoi on arrive ici.
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ inscription?: string; lien?: string; acces?: string }> }) {
  const { inscription, lien, acces } = await searchParams
  const motif = lien && MOTIFS.includes(lien) ? lien as Motif : acces ? 'acces' : null
  return <Connexion key={`${inscription}-${motif}`} inscription={inscription === '1'} motif={motif} />
}
