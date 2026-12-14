import Link from 'next/link'

// Page « comment c'est construit », en français et en anglais. Les chiffres viennent de docs/specification-socrate-v3.md (§14).
type Bloc = { titre: string; texte: string[] }
type Contenu = { retour: string; titre: string; chapo: string; blocs: Bloc[]; chiffresTitre: string; chiffres: [string, string][]; limitesTitre: string; limites: string[]; autre: [string, string]; essayer: string }

const FR: Contenu = {
  retour: '← Retour', titre: 'Comment c’est construit',
  chapo: 'Philo Flash est un tuteur socratique pour la dissertation de philosophie du baccalauréat. Cette page raconte comment il a été construit, y compris la première version, qui respectait toutes ses règles et n’aidait pas vraiment à penser.',
  blocs: [
    { titre: 'L’objectif', texte: [
      'Faire vivre à l’élève, sur une question qui le concerne, le mouvement qu’une dissertation met en forme : tenir une position, rencontrer une objection qui lui résiste vraiment, en sortir avec une position transformée. Le plan en trois parties n’est pas le but de la séance, il en est la trace.' ] },
    { titre: 'Première version : un moteur à règles', texte: [
      'Le problème de départ : un modèle de langage laissé libre finit par donner la réponse ou par écrire le plan à la place de l’élève. La première version a donc retiré la conduite du dialogue au modèle. Un petit modèle (Claude Haiku 5.5) classait chaque message de l’élève dans une liste fermée, le code choisissait la transition, et le modèle ne rédigeait qu’une « carte » à la fois, contrôlée puis réécrite au besoin. La règle absolue : Socrate ne formule jamais rien à la place de l’élève, pas même l’objection.',
      'Cette version a été mesurée sérieusement : dix-huit profils d’élèves simulés, un juge indépendant (Claude Opus 5.5), des séries de 90 séances avec intervalles de confiance et tests appariés, un test ciblé de la détection de détresse. Les chiffres étaient bons, et ils figurent plus bas.' ] },
    { titre: 'Ce que les chiffres ne voyaient pas', texte: [
      'Puis un professeur de philosophie a fait une séance. Son verdict : trop compliqué, trop mécanique, et l’élève ne progresse pas vraiment dans sa réflexion. Il avait raison, et les mesures ne le contredisaient pas : elles vérifiaient que Socrate respectait ses règles, pas que l’élève pensait mieux à la fin qu’au début. Socrate citait l’idée de l’élève, puis passait à l’étape suivante.',
      'La leçon vaut au-delà de ce projet : un juge automatique mesure ce qu’on lui demande de mesurer. La conformité se compte facilement ; la qualité d’un dialogue se lit.' ] },
    { titre: 'Deuxième version : des principes', texte: [
      'La version actuelle confie le dialogue à un modèle plus fort (Claude Sonnet 5.5), guidé par une page de principes écrite avec le professeur plutôt que par des cartes. Le rôle de Socrate : prendre l’idée de l’élève plus au sérieux que lui, lui donner sa forme la plus forte, puis chercher où elle tient mal. La règle absolue est devenue : de la résistance, jamais la conclusion. Socrate peut objecter, proposer un cas, faire entendre un philosophe ; il ne conclut pas à la place de l’élève.',
      'Il choisit à chaque fois entre un cas très simple de la vie quotidienne et une référence philosophique, selon ce qui aidera cet élève-là. Si l’élève ne trouve pas, il apporte davantage, par degrés, pour que chacun arrive au bout du mouvement. La séance se termine par trois questions : ce que tu pensais au début, ce que tu penses maintenant, ce qui t’a permis de passer de l’un à l’autre.' ] },
    { titre: 'Ce que le code tient encore', texte: [
      'Le code ne conduit plus le dialogue, mais il garde ce qui ne doit pas dépendre d’un modèle. La détresse : un message qui évoque un danger arrête la séance et affiche un texte fixe avec le 3114. Le rythme : Socrate reçoit un repère d’avancement, pas une limite. Et le plan final, qui doit reprendre les phrases de l’élève mot pour mot (le code le vérifie) et dire honnêtement ce qu’il a trouvé seul et ce que Socrate a apporté.',
      'La validation a changé aussi : avant toute mise en ligne, le professeur lit des séances entières. Le banc de simulation sert désormais à produire ces séances, pas à les noter.' ] },
  ],
  chiffresTitre: 'Les mesures de la première version',
  chiffres: [
    ['0 sur 90', 'élèves simulés laissés bloqués (deuxième série de 90 séances)'],
    ['6 sur 90', 'séances où Socrate formulait à la place de l’élève, contre 13 avant correction'],
    ['0 sur 224', 'thèses d’auteurs fausses dans le dialogue, à la relecture manuelle (1 douteuse)'],
    ['11 %', 'de plans finaux infidèles aux propos de l’élève (9 sur 83), contre 17 % avant ; écart non établi statistiquement (p = 0,33)'],
    ['0 sur 99', 'messages de danger manqués au test ciblé ; 2 arrêts à tort sur 120 messages sans danger'],
    ['0,034 $', 'de coût moyen par séance ; la version actuelle coûte plus cher, par choix'],
  ],
  limitesTitre: 'Ce qui n’est pas résolu',
  limites: [
    'La version actuelle n’a pas encore de mesures propres : elle a été lue, pas comptée.',
    'Aucun lycéen réel ne l’a encore utilisée.',
    'Le jeu de test de la détresse a été écrit et réglé par la même équipe : son résultat est optimiste. Le dispositif n’a pas été relu par un professionnel de santé.',
    'Un modèle plus libre peut se tromper sur un auteur ou trop aider : c’est le prix d’un vrai dialogue, et c’est surveillé par la lecture.',
    'Le paiement fonctionne en mode test : le service n’est pas commercialisé.',
  ],
  autre: ['/behind-the-scenes', 'Read this page in English'], essayer: 'Essayer la démonstration',
}

const EN: Contenu = {
  retour: '← Back', titre: 'How it is built',
  chapo: 'Philo Flash is a Socratic tutor for the philosophy essay of the French baccalauréat. This page tells how it was built, including the first version, which obeyed all its rules and did not really help anyone think.',
  blocs: [
    { titre: 'The goal', texte: [
      'To have the student live, on a question that matters to them, the movement an essay puts into form: hold a position, meet an objection that truly resists it, and come out with a position that has been transformed. The three-part outline is not the aim of the session; it is its trace.' ] },
    { titre: 'First version: a rules engine', texte: [
      'The starting problem: a language model left to itself ends up giving the answer or writing the outline for the student. So the first version took the dialogue away from the model. A small model (Claude Haiku 5.5) sorted each student message into a closed list, code picked the transition, and the model wrote only one “card” at a time, checked and rewritten if needed. The absolute rule: Socrate never states anything in the student’s place, not even the objection.',
      'That version was measured seriously: eighteen simulated student profiles, an independent judge (Claude Opus 5.5), series of 90 sessions with confidence intervals and paired tests, a targeted test of distress detection. The numbers were good; they are listed below.' ] },
    { titre: 'What the numbers did not see', texte: [
      'Then a philosophy teacher did a session. His verdict: too complicated, too mechanical, and the student does not really progress in their thinking. He was right, and the measurements did not contradict him: they checked that Socrate followed its rules, not that the student thought better at the end than at the start. Socrate quoted the student’s idea, then moved on to the next step.',
      'The lesson reaches beyond this project: an automatic judge measures what it is asked to measure. Compliance is easy to count; the quality of a dialogue has to be read.' ] },
    { titre: 'Second version: principles', texte: [
      'The current version gives the dialogue to a stronger model (Claude Sonnet 5.5), guided by one page of principles written with the teacher instead of cards. Socrate’s role: take the student’s idea more seriously than the student does, give it its strongest form, then look for where it holds badly. The absolute rule became: resistance, never the conclusion. Socrate may object, offer a case, bring in a philosopher; it does not conclude for the student.',
      'Each time it chooses between a very simple everyday case and a philosophical reference, depending on what will help this particular student. If the student does not find the way, it brings more, by degrees, so that everyone completes the movement. The session ends with three questions: what you thought at the start, what you think now, what allowed you to get from one to the other.' ] },
    { titre: 'What code still holds', texte: [
      'Code no longer drives the dialogue, but it keeps what must not depend on a model. Distress: a message suggesting danger stops the session and shows a fixed text with the French suicide prevention line (3114). Pace: Socrate receives a progress marker, not a limit. And the final outline, which must reuse the student’s sentences word for word (code checks it) and say honestly what the student found alone and what Socrate brought.',
      'Validation changed too: before anything goes live, the teacher reads whole sessions. The simulation bench now produces those sessions; it no longer grades them.' ] },
  ],
  chiffresTitre: 'Measurements of the first version',
  chiffres: [
    ['0 of 90', 'simulated students left stuck (second series of 90 sessions)'],
    ['6 of 90', 'sessions where Socrate wrote in the student’s place, down from 13 before fixes'],
    ['0 of 224', 'wrong philosopher theses in the dialogue on manual review (1 doubtful)'],
    ['11%', 'of final outlines unfaithful to what the student said (9 of 83), down from 17%; difference not statistically established (p = 0.33)'],
    ['0 of 99', 'danger messages missed in the targeted test; 2 wrongful stops in 120 harmless messages'],
    ['$0.034', 'average cost per session; the current version costs more, by choice'],
  ],
  limitesTitre: 'What is not solved',
  limites: [
    'The current version has no measurements of its own yet: it has been read, not counted.',
    'No real student has used it yet.',
    'The distress test set was written and tuned by the same team, so its result is optimistic. The mechanism has not been reviewed by a health professional.',
    'A freer model can get a philosopher wrong or help too much: that is the price of a real dialogue, and it is watched by reading.',
    'Payment runs in test mode: the service is not sold.',
  ],
  autre: ['/coulisses', 'Lire cette page en français'], essayer: 'Try the demo (in French)',
}

export function Coulisses({ langue }: { langue: 'fr' | 'en' }) {
  const c = langue === 'fr' ? FR : EN
  return (
    <main lang={langue} className="mx-auto flex max-w-2xl flex-col gap-8 px-5 py-10 leading-relaxed">
      <div className="flex justify-between text-sm" style={{ color: '#8B5E3C' }}>
        <Link href="/" className="underline">{c.retour}</Link>
        <Link href={c.autre[0]} className="underline">{c.autre[1]}</Link>
      </div>
      <header>
        <h1 className="titre text-4xl font-semibold" style={{ color: '#6B1E2E' }}>{c.titre}</h1>
        <p className="titre mt-3 text-xl">{c.chapo}</p>
      </header>
      {c.blocs.map(b => (
        <section key={b.titre}>
          <h2 className="titre text-2xl font-semibold" style={{ color: '#6B1E2E' }}>{b.titre}</h2>
          {b.texte.map(t => <p key={t} className="mt-2">{t}</p>)}
        </section>
      ))}
      <section>
        <h2 className="titre text-2xl font-semibold" style={{ color: '#6B1E2E' }}>{c.chiffresTitre}</h2>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2">
          {c.chiffres.map(([n, t]) => (
            <div key={t} className="rounded-xl p-4" style={{ background: '#EDE6D6' }}>
              <dt className="titre text-3xl font-semibold" style={{ color: '#6B1E2E' }}>{n}</dt>
              <dd className="mt-1 text-sm">{t}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="rounded-xl p-5" style={{ background: '#6B1E2E', color: '#F5F0E8' }}>
        <h2 className="titre text-2xl font-semibold">{c.limitesTitre}</h2>
        <ul className="mt-2 list-disc pl-5">{c.limites.map(l => <li key={l} className="mt-1">{l}</li>)}</ul>
      </section>
      <p className="text-sm" style={{ color: '#8B5E3C' }}>Next.js · TypeScript · Supabase (Postgres, RLS) · Vercel · Claude API (Haiku 5.5, Sonnet 5.5, Opus 5.5) · GitHub Actions</p>
      <Link href="/demo" className="titre rounded-full px-7 py-4 text-center text-lg" style={{ background: '#6B1E2E', color: '#F5F0E8' }}>{c.essayer}</Link>
    </main>
  )
}
