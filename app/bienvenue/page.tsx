import Link from 'next/link'
import { OwlLogo } from '@/components/OwlLogo'
import { getDilemmeduJour } from '@/lib/getDilemmeduJour'
import { GRATUITES } from '@/lib/offres'

export const dynamic = 'force-dynamic'

const ETAPES = [
  ['Ta première réponse', 'Un dilemme, et ce que tu en penses à chaud. C’est le point de départ de ta copie.'],
  ['L’objection', 'Socrate ne te donne jamais la réponse. Il t’aide à trouver toi-même ce qui cloche dans ta première idée, puis te fait rencontrer un philosophe.'],
  ['Ta réponse finale', 'Tu corriges ou tu dépasses ta première réponse. Tu viens de construire un plan en trois parties.'],
]

// Page de présentation, affichée sur / aux visiteurs non connectés (voir middleware.ts).
export default function Bienvenue() {
  const d = getDilemmeduJour()
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-10 px-5 py-12">
      <header className="flex flex-col items-center gap-4 text-center">
        <OwlLogo size={72} />
        <h1 className="titre text-5xl font-semibold" style={{ color: '#6B1E2E' }}>Philo Flash</h1>
        <p className="titre text-2xl">Le bac de philo ne note pas ta réponse. Il note ton chemin pour y arriver.</p>
        <p>Chaque jour, un dilemme et dix minutes de discussion avec Socrate pour prendre le réflexe de la dissertation : une réponse, son objection, une réponse meilleure.</p>
      </header>

      <section className="rounded-xl p-5 text-center" style={{ background: '#EDE6D6' }}>
        <p className="titre text-sm uppercase tracking-wide" style={{ color: '#8B5E3C' }}>Le dilemme du jour · {d.notion}</p>
        <p className="titre mt-1 text-2xl font-semibold" style={{ color: '#6B1E2E' }}>{d.texte}</p>
        <Link href="/demo" className="titre mt-4 block rounded-full px-7 py-4 text-lg" style={{ background: '#6B1E2E', color: '#F5F0E8' }}>Essayer tout de suite, sans compte</Link>
        <Link href="/login" className="titre mt-3 block rounded-full border px-7 py-3 text-lg" style={{ borderColor: 'rgba(107,30,46,.25)', color: '#6B1E2E' }}>Créer un compte ou me connecter</Link>
        <p className="mt-3 text-sm" style={{ color: '#8B5E3C' }}>{GRATUITES} dilemmes gratuits avec un compte. <Link href="/tarifs" className="underline">Voir les formules</Link></p>
      </section>

      <section>
        <h2 className="titre text-3xl font-semibold" style={{ color: '#6B1E2E' }}>Comment se passe une séance</h2>
        <ol className="mt-4 flex flex-col gap-3">
          {ETAPES.map(([titre, texte], i) => (
            <li key={titre} className="rounded-xl p-4" style={{ background: ['#EDE6D6', '#E6D9C3', '#DCCBB0'][i] }}>
              <p className="titre text-xl font-semibold">{i + 1}. {titre}</p>
              <p className="mt-1">{texte}</p>
            </li>
          ))}
        </ol>
        <p className="mt-4">À la fin, tu reçois ton plan : tes propres phrases, un exemple de formulation pour ta copie, et une fiche sur chaque philosophe rencontré. Tout est gardé dans tes archives.</p>
      </section>

      <section className="rounded-xl p-5" style={{ background: '#6B1E2E', color: '#F5F0E8' }}>
        <h2 className="titre text-2xl font-semibold">Ce que Socrate ne fait pas</h2>
        <p className="mt-2">Il n&apos;écrit pas ta dissertation et ne te souffle ni la problématique ni le contenu de tes parties. Il pose des questions, et il ne te laisse pas bloqué. Les réponses sont générées par une intelligence artificielle : elles peuvent contenir des erreurs et ne remplacent pas ton professeur.</p>
      </section>

      <footer className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm" style={{ color: '#8B5E3C' }}>
        <Link href="/coulisses" className="underline">Comment c&apos;est construit</Link>
        <Link href="/behind-the-scenes" className="underline">How it is built (English)</Link>
        <Link href="/tarifs" className="underline">Formules</Link>
        <Link href="/legal" className="underline">Mentions légales et confidentialité</Link>
      </footer>
    </main>
  )
}
