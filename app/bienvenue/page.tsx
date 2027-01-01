import Link from 'next/link'
import { TitreDilemme } from '@/components/TitreDilemme'
import { ADRESSE_SITE } from '@/lib/adresse'
import { getDilemmeduJour } from '@/lib/getDilemmeduJour'
import { traduction } from '@/lib/langue-serveur'
import { GRATUITES } from '@/lib/offres'

export const dynamic = 'force-dynamic'
export const generateMetadata = async () => {
  const { l, t } = await traduction()
  return {
    alternates: { canonical: '/' }, // cette page est celle qu'on voit sur /
    title: t('PhiloDilemme : s’entraîner à la dissertation du bac de philo', 'PhiloDilemme: practise the French philosophy essay'),
    description: l === 'en'
      ? `Answer a dilemma, face Socrate’s objection, and leave with a three-part outline for the French philosophy exam. ${GRATUITES} free dilemmas.`
      : `Réponds à un dilemme, affronte l’objection de Socrate et repars avec un plan en trois parties pour le bac de philo. ${GRATUITES} dilemmes gratuits.`,
  }
}
// Le nom que Google affiche au-dessus du lien (developers.google.com/search/docs/appearance/site-names).
const NOM_DU_SITE = JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebSite', name: 'PhiloDilemme', alternateName: 'Philo Dilemme', url: `${ADRESSE_SITE}/` })

// Page de présentation, affichée sur / aux visiteurs non connectés (voir middleware.ts).
export default async function Bienvenue() {
  const d = getDilemmeduJour()
  const { l, t } = await traduction()
  const ETAPES = [
    [t('Ta première réponse', 'Your first answer'), t('Un dilemme, et ce que tu en penses à chaud. C’est le point de départ de ta copie.', 'A dilemma, and what you think of it on the spot. That is where your essay starts.')],
    [t('L’objection', 'The objection'), t('Socrate ne te donne jamais la réponse. Il t’oppose un cas, une distinction ou un philosophe qui résiste à ta première idée.', 'Socrate never gives you the answer. He brings a case, a distinction or a philosopher that resists your first idea.')],
    [t('Ta réponse finale', 'Your final answer'), t('Tu corriges ou tu dépasses ta première réponse. Tu viens de construire un plan en trois parties.', 'You correct or go beyond your first answer. You have just built a three-part outline.')],
  ]
  return (
    <main className="mx-auto flex max-w-[37rem] flex-col gap-12 px-6 py-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: NOM_DU_SITE }} />
      <header className="marge">
        <p className="enseigne mb-5">PhiloDilemme</p>
        <div lang="fr"><TitreDilemme texte={d.texte} /></div>
        <p className="mt-7"><Link href="/login?inscription=1" className="bouton">{t('Créer un compte gratuit', 'Create a free account')}</Link></p>
        <p className="note mt-4">{t('Déjà un compte ?', 'Already have an account?')} <Link href="/login">{t('Me connecter', 'Sign in')}</Link></p>
        <p className="note mt-6">
          {l === 'en'
            ? `Today's dilemma, shown in French, the language of the exam. With a free account, ${GRATUITES} complete dilemmas, with the outline and the author notes. With a paid plan, one dilemma every day. `
            : `Le dilemme du jour, sur ${d.notion.toLowerCase()}. Avec un compte gratuit, ${GRATUITES} dilemmes complets, avec le plan et les fiches. Avec une formule payante, un dilemme chaque jour. `}
          <Link href="/tarifs">{t('Voir les formules', 'See the plans')}</Link>
        </p>
      </header>

      <section>
        <h2 className="titre text-[1.6rem]">{t('Le bac de philo ne note pas ta réponse. Il note ton chemin pour y arriver.', 'The philosophy exam does not grade your answer. It grades the path that leads to it.')}</h2>
        <p className="mt-3">{t('Chaque jour, un dilemme et une discussion avec Socrate pour prendre le réflexe de la dissertation : une réponse, son objection, une réponse meilleure.', 'Every day, a dilemma and a discussion with Socrate to build the reflex of the French essay: an answer, its objection, a better answer.')}</p>
      </section>

      <section>
        <h2 className="titre text-[1.6rem]">{t('Comment se passe une séance', 'How a session works')}</h2>
        <ol className="mt-3 flex flex-col gap-3">
          {ETAPES.map(([titre, texte], i) => (
            <li key={titre} className="grid grid-cols-[2.4rem_minmax(0,1fr)]">
              <span className="titre vert text-[1.15rem] leading-[1.5]">{['I', 'II', 'III'][i]}</span>
              <div><p className="font-medium">{titre}</p><p>{texte}</p></div>
            </li>
          ))}
        </ol>
        <p className="mt-4">{t('À la fin, tu reçois ton plan : ton idée rédigée pour ta copie, et une fiche sur chaque philosophe rencontré. Tout est gardé dans tes archives.', 'At the end you receive your outline: your idea written up for your essay, and a note on each philosopher you met. Everything is kept in your archive.')}</p>
      </section>

      <section>
        <h2 className="titre text-[1.6rem]">{t('Ce que Socrate ne fait pas', 'What Socrate does not do')}</h2>
        <p className="mt-3">{t('Il n’écrit pas ta dissertation et ne te souffle ni la problématique ni le contenu de tes parties. Il pose des questions, et il ne te laisse pas bloqué. Les réponses sont générées par une intelligence artificielle : elles peuvent contenir des erreurs et ne remplacent pas ton professeur.', 'He does not write your essay, and he gives you neither the central question nor the content of your parts. He asks questions, and he does not leave you stuck. The replies are generated by an artificial intelligence: they may contain errors and do not replace your teacher.')}</p>
      </section>

      <footer className="bloc note flex flex-wrap gap-x-5 gap-y-2">
        <Link href="/tarifs">{t('Formules', 'Plans')}</Link>
        <Link href="/legal">{t('Mentions légales et confidentialité', 'Legal notice and privacy')}</Link>
      </footer>
    </main>
  )
}
