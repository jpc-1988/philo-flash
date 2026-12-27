import Link from 'next/link'
import { langue } from '@/lib/langue-serveur'

export const metadata = { title: 'Mentions légales — Philo Flash' }

const A = ({ children }: { children: React.ReactNode }) => <mark className="bg-yellow-200">{children}</mark>
// L'email de contact se règle dans Vercel (NEXT_PUBLIC_CONTACT_EMAIL), sans toucher au code.
const EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL
// Représentant dans l'Union (RGPD, art. 27) : affiché seulement quand les deux variables sont réglées dans Vercel.
const REP_NOM = process.env.NEXT_PUBLIC_REPRESENTANT_NOM?.trim()
const REP_EMAIL = process.env.NEXT_PUBLIC_REPRESENTANT_EMAIL?.trim()
const Contact = () => EMAIL ? <a href={`mailto:${EMAIL}`} className="underline">{EMAIL}</a> : <A>[email de contact]</A>

export default async function LegalPage() {
  const en = (await langue()) === 'en'
  return (
    <main className="mx-auto max-w-2xl px-5 py-10 text-[15px] leading-relaxed">
      <Link href="/" className="lien note">← Retour</Link>
      <h1 className="titre mt-4 text-3xl">Mentions légales et confidentialité</h1>
      <p className="mt-2 text-sm italic">Dernière mise à jour : décembre 2026.</p>
      {en && <p lang="en" className="marge-grise note mt-4">This legal notice is published in French only, the language of the service and of its users. In short: the site is run by an individual based in the United States; it is not on sale (the purchase flow is in test mode); your messages are sent to Anthropic to generate the replies; data is stored in the United States with Supabase and Vercel; from the Account page you can download everything and delete your account. One thing is kept after deletion: a code calculated from your email address, with the number of free dilemmas started and the date of the last one, for 12 months, so that the free offer is used once per address.</p>}

      <h2 className="titre mt-6 text-2xl">Éditeur</h2>
      <p>Philo Flash est proposé par Jean-Philippe Chemineau, personne physique résidant aux États-Unis. Le service n&apos;est pas commercialisé à ce jour : le parcours d&apos;achat fonctionne en mode test et aucun paiement n&apos;est demandé ni encaissé. Directeur de la publication : Jean-Philippe Chemineau. Contact : <Contact />.</p>

      <h2 className="titre mt-6 text-2xl">Hébergement</h2>
      <p>Site hébergé par Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis. Base de données et authentification : Supabase Inc.</p>

      <h2 className="titre mt-6 text-2xl">Nature du service</h2>
      <p>Philo Flash est un outil d&apos;entraînement à la réflexion philosophique. Les réponses sont générées par une intelligence artificielle et peuvent contenir des erreurs : vérifie les références et les citations dans tes cours. Le service ne remplace pas ton professeur.</p>

      <h2 className="titre mt-6 text-2xl">Données personnelles</h2>
      <p>Responsable du traitement : l&apos;éditeur ci-dessus, qui réside aux États-Unis. Les données sont hébergées aux États-Unis. Données enregistrées : adresse email, mot de passe (chiffré, jamais lisible), les plans et fiches générés (le plan reprend certaines de tes phrases), la date de tes séances et ta formule. La conversation en cours est gardée tant que le dilemme n&apos;est pas terminé, y compris d&apos;un jour à l&apos;autre, pour pouvoir la reprendre, puis effacée dès que le plan est enregistré. Ses messages sont transmis à Anthropic pour générer les réponses. Finalités : fournir le service et conserver tes archives. Base légale : exécution du service que tu demandes.</p>
      <p className="mt-2">Prestataires qui traitent tes données : Anthropic (génération des réponses : le texte de tes messages lui est envoyé), Supabase (base de données et connexion) et Vercel (hébergement), tous situés aux États-Unis. Si tu passes par la page de paiement, Stripe reçoit ton adresse email et les informations de paiement que tu saisis chez lui ; Philo Flash ne voit jamais ton numéro de carte. Tes messages ne sont pas vendus.</p>
      {REP_NOM && REP_EMAIL && (
        <>
          <p className="mt-2">Représentant dans l&apos;Union européenne (article 27 du RGPD) : l&apos;éditeur n&apos;étant pas établi dans l&apos;Union européenne, il a désigné comme représentant {REP_NOM}, établi en France, <a href={`mailto:${REP_EMAIL}`} className="underline">{REP_EMAIL}</a>. Tu peux lui adresser toute question sur tes données personnelles, en plus ou à la place de l&apos;éditeur.</p>
          {en && <p lang="en" className="marge-grise note mt-2">Representative in the European Union (GDPR, Article 27): {REP_NOM}, established in France, <a href={`mailto:${REP_EMAIL}`} className="underline">{REP_EMAIL}</a>. You may contact the representative about your personal data, in addition to or instead of the publisher.</p>}
        </>
      )}
      <p className="mt-2">Durée de conservation : tant que ton compte existe. Depuis la page Compte, tu peux à tout moment télécharger toutes tes données, supprimer un plan, ou supprimer ton compte et tes données, à l&apos;exception décrite ci-dessous. Tu peux aussi écrire à <Contact />. Droits : accès, rectification, effacement, limitation, opposition, portabilité. En cas de difficulté, tu peux saisir la CNIL (cnil.fr).</p>
      <p className="mt-2">Exception : une empreinte calculée à partir de ton adresse email, le nombre de dilemmes gratuits commencés et la date du dernier sont gardés 12 mois après celui-ci, même si tu supprimes ton compte, pour que l&apos;offre gratuite ne serve qu&apos;une fois par adresse (base légale : intérêt légitime à prévenir les abus). L&apos;empreinte ne permet pas de relire l&apos;adresse, seulement de la reconnaître si elle sert de nouveau.</p>
      <p className="mt-2">Le service est réservé aux personnes de plus de 15 ans (âge du consentement numérique en France).</p>
      <p className="mt-2">Protection des élèves mineurs : l&apos;inscription demande de confirmer avoir plus de 15 ans ; chaque séance rappelle que Socrate est une intelligence artificielle ; un message qui évoque un danger interrompt la séance et affiche des numéros d&apos;aide ; aucune publicité, aucun profilage, aucune revente de données ; aucune police, image ou mesure d&apos;audience n&apos;est chargée depuis un service tiers.</p>

      <p className="mt-2">Si tu vas mal : Philo Flash n&apos;est pas un service d&apos;écoute. Un message qui évoque un danger pour toi interrompt la séance et affiche des numéros d&apos;aide (3114, gratuit, jour et nuit). Ce message n&apos;est ni conservé ni signalé à qui que ce soit.</p>

      <h2 className="titre mt-6 text-2xl">Vente</h2>
      <p>Les <Link href="/legal/cgv" className="underline">conditions générales de vente</Link> sont publiées à l&apos;état de projet. Elles ne s&apos;appliqueront qu&apos;à l&apos;ouverture de la vente.</p>

      <h2 className="titre mt-6 text-2xl">Cookies</h2>
      <p>Seuls des cookies strictement nécessaires sont utilisés : ceux de ta connexion et, si tu changes de langue, celui qui retient ton choix. Aucun cookie publicitaire ou de mesure d&apos;audience.</p>

      <h2 className="titre mt-6 text-2xl">Propriété intellectuelle</h2>
      <p>Le site, son design et ses contenus sont protégés. Les plans et fiches générés pour toi sont à ta disposition pour tes révisions.</p>
    </main>
  )
}
