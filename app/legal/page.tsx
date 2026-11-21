import Link from 'next/link'

export const metadata = { title: 'Mentions légales — Philo Flash' }

const A = ({ children }: { children: React.ReactNode }) => <mark className="bg-yellow-200">{children}</mark>
// L'email de contact se règle dans Vercel (NEXT_PUBLIC_CONTACT_EMAIL), sans toucher au code.
const EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL
const Contact = () => EMAIL ? <a href={`mailto:${EMAIL}`} className="underline">{EMAIL}</a> : <A>[email de contact]</A>

export default function LegalPage() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-10 text-[15px] leading-relaxed">
      <Link href="/" className="text-sm underline" style={{ color: '#8B5E3C' }}>← Retour</Link>
      <h1 className="titre mt-4 text-3xl font-semibold" style={{ color: '#6B1E2E' }}>Mentions légales et confidentialité</h1>
      <p className="mt-2 text-sm italic">Dernière mise à jour : novembre 2026.</p>

      <h2 className="titre mt-6 text-2xl">Éditeur</h2>
      <p>Philo Flash est un service gratuit, proposé à titre non professionnel et sans aucune activité commerciale, par Jean-Philippe Chemineau, personne physique résidant aux États-Unis. Directeur de la publication : Jean-Philippe Chemineau. Contact : <Contact />.</p>

      <h2 className="titre mt-6 text-2xl">Hébergement</h2>
      <p>Site hébergé par Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis. Base de données et authentification : Supabase Inc.</p>

      <h2 className="titre mt-6 text-2xl">Nature du service</h2>
      <p>Philo Flash est un outil d&apos;entraînement à la réflexion philosophique. Les réponses sont générées par une intelligence artificielle et peuvent contenir des erreurs : vérifie les références et les citations dans tes cours. Le service ne remplace pas ton professeur.</p>

      <h2 className="titre mt-6 text-2xl">Données personnelles</h2>
      <p>Responsable du traitement : l&apos;éditeur ci-dessus, qui réside aux États-Unis. Les données sont hébergées aux États-Unis. Données collectées : adresse email, mot de passe (chiffré, jamais lisible), tes messages dans les conversations, et les plans et fiches générés. Finalités : fournir le service et conserver tes archives. Base légale : exécution du service que tu demandes.</p>
      <p className="mt-2">Prestataires qui traitent tes données : Anthropic (génération des réponses : le texte de tes messages lui est envoyé), Supabase (base de données et connexion) et Vercel (hébergement), tous situés aux États-Unis. Tes messages ne sont pas vendus.</p>
      <p className="mt-2">Durée de conservation : tant que ton compte existe. Tu peux demander la suppression de ton compte et de tes données à tout moment à <Contact />. Droits : accès, rectification, effacement, limitation, opposition, portabilité. En cas de difficulté, tu peux saisir la CNIL (cnil.fr).</p>
      <p className="mt-2">Le service est réservé aux personnes de plus de 15 ans (âge du consentement numérique en France).</p>

      <h2 className="titre mt-6 text-2xl">Cookies</h2>
      <p>Seuls des cookies strictement nécessaires à ta connexion sont utilisés. Aucun cookie publicitaire ou de mesure d&apos;audience.</p>

      <h2 className="titre mt-6 text-2xl">Propriété intellectuelle</h2>
      <p>Le site, son design et ses contenus sont protégés. Les plans et fiches générés pour toi sont à ta disposition pour tes révisions.</p>
    </main>
  )
}
