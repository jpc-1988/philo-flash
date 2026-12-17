import Link from 'next/link'
import { TitreDilemme } from '@/components/TitreDilemme'
import { getDilemmeduJour } from '@/lib/getDilemmeduJour'
import { GRATUITES } from '@/lib/offres'

export const dynamic = 'force-dynamic'

const ETAPES = [
  ['Ta première réponse', 'Un dilemme, et ce que tu en penses à chaud. C’est le point de départ de ta copie.'],
  ['L’objection', 'Socrate ne te donne jamais la réponse. Il t’oppose un cas, une distinction ou un philosophe qui résiste à ta première idée.'],
  ['Ta réponse finale', 'Tu corriges ou tu dépasses ta première réponse. Tu viens de construire un plan en trois parties.'],
]

// Page de présentation, affichée sur / aux visiteurs non connectés (voir middleware.ts).
export default function Bienvenue() {
  const d = getDilemmeduJour()
  return (
    <main className="mx-auto flex max-w-[37rem] flex-col gap-12 px-6 py-8">
      <header className="marge">
        <p className="enseigne mb-5">Philo Flash</p>
        <TitreDilemme texte={d.texte} />
        <p className="mt-6"><Link href="/demo" className="lien lien-fort">Répondre à Socrate, sans compte</Link></p>
        <p className="note">ou <Link href="/login">créer un compte ou me connecter</Link></p>
        <p className="note mt-6">Le dilemme du jour, sur {d.notion.toLowerCase()}. {GRATUITES} dilemmes gratuits avec un compte, <Link href="/tarifs">voir les formules</Link>.</p>
      </header>

      <section>
        <h2 className="titre text-[1.6rem]">Le bac de philo ne note pas ta réponse. Il note ton chemin pour y arriver.</h2>
        <p className="mt-3">Chaque jour, un dilemme et une discussion avec Socrate pour prendre le réflexe de la dissertation : une réponse, son objection, une réponse meilleure.</p>
      </section>

      <section>
        <h2 className="titre text-[1.6rem]">Comment se passe une séance</h2>
        <ol className="mt-3 flex flex-col gap-3">
          {ETAPES.map(([titre, texte], i) => (
            <li key={titre} className="grid grid-cols-[2.4rem_minmax(0,1fr)]">
              <span className="titre vert text-[1.15rem] leading-[1.5]">{['I', 'II', 'III'][i]}</span>
              <div><p className="font-medium">{titre}</p><p>{texte}</p></div>
            </li>
          ))}
        </ol>
        <p className="mt-4">À la fin, tu reçois ton plan : ton idée rédigée pour ta copie, et une fiche sur chaque philosophe rencontré. Tout est gardé dans tes archives.</p>
      </section>

      <section>
        <h2 className="titre text-[1.6rem]">Ce que Socrate ne fait pas</h2>
        <p className="mt-3">Il n&apos;écrit pas ta dissertation et ne te souffle ni la problématique ni le contenu de tes parties. Il pose des questions, et il ne te laisse pas bloqué. Les réponses sont générées par une intelligence artificielle : elles peuvent contenir des erreurs et ne remplacent pas ton professeur.</p>
      </section>

      <footer className="bloc note flex flex-wrap gap-x-5 gap-y-2">
        <Link href="/coulisses">Comment c&apos;est construit</Link>
        <Link href="/behind-the-scenes">How it is built (English)</Link>
        <Link href="/tarifs">Formules</Link>
        <Link href="/legal">Mentions légales et confidentialité</Link>
      </footer>
    </main>
  )
}
