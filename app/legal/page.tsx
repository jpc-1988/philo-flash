import Link from 'next/link'

export const metadata = { title: 'Mentions légales — Philo Flash' }

const A = ({ children }: { children: React.ReactNode }) => <mark className="bg-yellow-200">{children}</mark>

export default function LegalPage() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-10 text-[15px] leading-relaxed">
      <Link href="/" className="text-sm underline" style={{ color: '#8B5E3C' }}>← Retour</Link>
      <h1 className="titre mt-4 text-3xl font-semibold" style={{ color: '#6B1E2E' }}>Mentions légales et confidentialité</h1>
      <p className="mt-2 text-sm italic">Version provisoire : les passages surlignés sont à compléter avant la mise en ligne publique.</p>

      <h2 className="titre mt-6 text-2xl">Éditeur</h2>
      <p>Philo Flash est édité par <A>[PRÉNOM NOM]</A>, entrepreneur individuel <A>[SIRET]</A>, <A>[adresse de domiciliation]</A>. Contact : <A>[email]</A>. Directeur de la publication : <A>[PRÉNOM NOM]</A>.</p>

      <h2 className="titre mt-6 text-2xl">Hébergement</h2>
      <p>Site hébergé par Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis. Base de données et authentification : Supabase Inc.</p>

      <h2 className="titre mt-6 text-2xl">Nature du service</h2>
      <p>Philo Flash est un outil d&apos;entraînement à la réflexion philosophique. Les réponses sont générées par une intelligence artificielle et peuvent contenir des erreurs : vérifie les références et les citations dans tes cours. Le service ne remplace pas ton professeur.</p>

      <h2 className="titre mt-6 text-2xl">Données personnelles</h2>
      <p>Responsable du traitement : l&apos;éditeur ci-dessus. Données collectées : adresse email, mot de passe (chiffré, jamais lisible), tes messages dans les conversations, et les plans et fiches générés. Finalités : fournir le service et conserver tes archives. Base légale : exécution du service que tu demandes.</p>
      <p className="mt-2">Prestataires qui traitent tes données : Anthropic (génération des réponses, États-Unis), Supabase (base de données), Vercel (hébergement). Certains sont situés hors de l&apos;Union européenne ; les transferts reposent sur les garanties prévues par le RGPD (clauses contractuelles types). Tes messages ne sont pas vendus.</p>
      <p className="mt-2">Durée de conservation : tant que ton compte existe. Tu peux demander la suppression de ton compte et de tes données à tout moment à <A>[email]</A>. Droits : accès, rectification, effacement, limitation, opposition, portabilité. En cas de difficulté, tu peux saisir la CNIL (cnil.fr).</p>
      <p className="mt-2">Le service est réservé aux personnes de plus de 15 ans (âge du consentement numérique en France).</p>

      <h2 className="titre mt-6 text-2xl">Cookies</h2>
      <p>Seuls des cookies strictement nécessaires à ta connexion sont utilisés. Aucun cookie publicitaire ou de mesure d&apos;audience.</p>

      <h2 className="titre mt-6 text-2xl">Propriété intellectuelle</h2>
      <p>Le site, son design et ses contenus sont protégés. Les plans et fiches générés pour toi sont à ta disposition pour tes révisions.</p>
    </main>
  )
}
