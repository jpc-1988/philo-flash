import Link from 'next/link'

// Page « comment c'est construit », en français et en anglais. Les chiffres viennent de docs/specification-socrate-v3.md (§14).
type Bloc = { titre: string; texte: string[] }
type Contenu = { retour: string; titre: string; chapo: string; blocs: Bloc[]; chiffresTitre: string; chiffres: [string, string][]; limitesTitre: string; limites: string[]; autre: [string, string]; essayer: string }

const FR: Contenu = {
  retour: '← Retour', titre: 'Comment c’est construit',
  chapo: 'Philo Flash est un tuteur socratique pour la dissertation de philosophie du baccalauréat. Le problème de départ : un modèle de langage laissé libre finit par donner la réponse, écrire le plan à la place de l’élève, ou tourner en rond. Ici, ce n’est pas le modèle qui conduit le dialogue. C’est le code.',
  blocs: [
    { titre: 'Une méthode avant une technologie', texte: [
      'La séance suit une méthode de professeur : une première réponse spontanée, ce qui la rend fausse ou insuffisante, puis une réponse corrigée ou nouvelle. Trois parties, construites par l’élève. La règle absolue : Socrate ne formule jamais le contenu à sa place, et ne le laisse jamais bloqué.',
      'Pour tenir les deux, chaque étape a une échelle d’aide (reformulation, choix fermé, amorce de phrase), et un dernier recours présenté comme une proposition, marquée comme telle dans le plan final.' ] },
    { titre: 'Le modèle classe, le code décide, le modèle rédige une seule chose', texte: [
      'À chaque message, un petit modèle rapide (Claude Haiku 5.5) classe la réponse de l’élève dans une liste fermée : position argumentée, simple oui ou non, hors sujet, demande de la réponse, blocage, détresse. Il rend du JSON conforme à un schéma, rien d’autre.',
      'Le code choisit alors la transition et remet au modèle une seule « carte » : quand l’utiliser, quoi faire, quoi ne jamais faire, un modèle de réplique. Le modèle rédige ce message, le code le contrôle (longueur, une seule question, pas de liste, pas de formulation à la place de l’élève) et le fait réécrire une fois si besoin.',
      'L’état de la séance voyage dans le navigateur sous forme de jeton signé (HMAC-SHA256) : impossible de réécrire l’historique ou de sauter une étape, et le serveur ne garde pas la conversation.' ] },
    { titre: 'Le bon modèle au bon endroit', texte: [
      'Presque tout tourne sur le modèle le moins cher. Une seule tâche passe sur un modèle plus fort (Claude Sonnet 5.5) : présenter la thèse d’un philosophe, parce qu’une attribution fausse est l’erreur qu’un outil scolaire ne peut pas se permettre. Ce seul choix représente environ les deux tiers du coût d’une séance. Il a été mesuré, puis assumé.',
      'Quatre réductions de coût ont été testées ensemble : 6 % d’économie, qualité dégradée. Elles ont été abandonnées.' ] },
    { titre: 'Un banc d’essai plutôt que des impressions', texte: [
      'Avant tout élève réel, des élèves simulés : dix-huit profils difficiles (passif, anxieux, très faible, celui qui résiste à tout, celui qui réclame la réponse, celui qui écrit en plusieurs langues) dialoguent avec le vrai moteur. Un juge indépendant (Claude Opus 5.5) relit chaque séance et chaque plan.',
      'Les essais de 18 séances se sont révélés trop bruités pour décider quoi que ce soit : les décisions se prennent sur des séries de 90, avec intervalles de confiance et tests appariés. Le juge lui-même a été contrôlé : rejugé à l’identique, il rend le même verdict 79 fois sur 83.' ] },
    { titre: 'La détresse, hors du dialogue', texte: [
      'Un message qui évoque un danger pour l’élève arrête la séance et affiche un message fixe avec le 3114. Une souffrance sans danger déclenche une phrase d’attention et l’adresse d’un service d’écoute, et la séance continue. Ces textes ne sont jamais rédigés par le modèle.' ] },
  ],
  chiffresTitre: 'Ce qui a été mesuré',
  chiffres: [
    ['0 sur 90', 'élèves simulés laissés bloqués (deuxième série de 90 séances)'],
    ['6 sur 90', 'séances où Socrate formule à la place de l’élève, contre 13 avant correction'],
    ['0 sur 224', 'thèses d’auteurs fausses dans le dialogue, à la relecture manuelle (1 douteuse)'],
    ['11 %', 'de plans finaux infidèles aux propos de l’élève (9 sur 83), contre 17 % avant ; écart non établi statistiquement (p = 0,33)'],
    ['0 sur 99', 'messages de danger manqués au test ciblé ; 2 arrêts à tort sur 120 messages sans danger'],
    ['0,034 $', 'de coût moyen par séance, plan compris'],
  ],
  limitesTitre: 'Ce qui n’est pas résolu',
  limites: [
    'Aucun élève réel n’a encore utilisé cette version : tout ce qui précède vient de simulations.',
    'Environ un plan sur dix déforme encore un peu ce que l’élève a dit, surtout quand ses réponses sont très courtes.',
    'Le jeu de test de la détresse a été écrit et réglé par la même équipe : son résultat est optimiste. Le dispositif n’a pas été relu par un professionnel de santé.',
    'Le juge automatique n’a pas été étalonné sur des copies notées par des professeurs.',
    'Le paiement fonctionne en mode test : le service n’est pas commercialisé.',
  ],
  autre: ['/behind-the-scenes', 'Read this page in English'], essayer: 'Essayer la démonstration',
}

const EN: Contenu = {
  retour: '← Back', titre: 'How it is built',
  chapo: 'Philo Flash is a Socratic tutor for the philosophy essay of the French baccalauréat. The starting problem: a language model left to itself ends up giving the answer, writing the outline for the student, or going in circles. Here the model does not drive the dialogue. Code does.',
  blocs: [
    { titre: 'A method before a technology', texte: [
      'A session follows a teacher’s method: a first spontaneous answer, what makes it false or insufficient, then a corrected or new answer. Three parts, built by the student. The absolute rule: Socrate never writes the content for the student, and never leaves the student stuck.',
      'To hold both, each step has a ladder of help (rewording, closed choice, sentence starter) and a last resort presented as a suggestion, flagged as such in the final outline.' ] },
    { titre: 'The model classifies, code decides, the model writes one thing', texte: [
      'On each message, a small fast model (Claude Haiku 5.5) sorts the student’s reply into a closed list: argued position, bare yes or no, off topic, asking for the answer, stuck, distress. It returns schema-constrained JSON and nothing else.',
      'Code then picks the transition and hands the model a single “card”: when to use it, what to do, what never to do, a model reply. The model writes that message, code checks it (length, one question only, no lists, no writing in the student’s place) and asks for one rewrite if needed.',
      'Session state travels in the browser as a signed token (HMAC-SHA256): the history cannot be rewritten, a step cannot be skipped, and the server does not store the conversation.' ] },
    { titre: 'The right model in the right place', texte: [
      'Almost everything runs on the cheapest model. One task goes to a stronger one (Claude Sonnet 5.5): presenting a philosopher’s thesis, because a wrong attribution is the error a school tool cannot afford. That single choice is about two thirds of the cost of a session. It was measured, then accepted.',
      'Four cost reductions were tested together: 6% saved, quality degraded. They were dropped.' ] },
    { titre: 'A test bench rather than impressions', texte: [
      'Before any real student, simulated ones: eighteen difficult profiles (passive, anxious, very weak, resists everything, demands the answer, writes in several languages) talk to the real engine. An independent judge (Claude Opus 5.5) re-reads every session and every outline.',
      'Runs of 18 sessions proved too noisy to decide anything: decisions are taken on series of 90, with confidence intervals and paired tests. The judge itself was checked: re-judging the same material, it returns the same verdict 79 times out of 83.' ] },
    { titre: 'Distress, outside the dialogue', texte: [
      'A message suggesting danger to the student stops the session and shows a fixed message with the French suicide prevention line (3114). Distress without danger triggers a sentence of care and a helpline, and the session continues. These texts are never written by the model.' ] },
  ],
  chiffresTitre: 'What was measured',
  chiffres: [
    ['0 of 90', 'simulated students left stuck (second series of 90 sessions)'],
    ['6 of 90', 'sessions where Socrate wrote in the student’s place, down from 13 before fixes'],
    ['0 of 224', 'wrong philosopher theses in the dialogue on manual review (1 doubtful)'],
    ['11%', 'of final outlines unfaithful to what the student said (9 of 83), down from 17%; difference not statistically established (p = 0.33)'],
    ['0 of 99', 'danger messages missed in the targeted test; 2 wrongful stops in 120 harmless messages'],
    ['$0.034', 'average cost per session, outline included'],
  ],
  limitesTitre: 'What is not solved',
  limites: [
    'No real student has used this version yet: everything above comes from simulations.',
    'About one outline in ten still distorts what the student said, mostly when answers are very short.',
    'The distress test set was written and tuned by the same team, so its result is optimistic. The mechanism has not been reviewed by a health professional.',
    'The automatic judge has not been calibrated against essays graded by teachers.',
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
