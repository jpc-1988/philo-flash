import Link from 'next/link'
import { langue } from '@/lib/langue-serveur'
import { PAIEMENT_REEL } from '@/lib/offres'

export const metadata = {
  title: 'Mentions légales — PhiloDilemme',
  description: 'Qui édite PhiloDilemme, où sont hébergées les données, ce que devient ce que tu écris à Socrate, et comment tout télécharger ou supprimer ton compte.',
}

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
    <main lang="fr" className="mx-auto max-w-2xl px-5 py-10 text-[15px] leading-relaxed">
      <Link href="/" className="lien note">← Retour</Link>
      <h1 className="titre mt-4 text-3xl">Mentions légales et confidentialité</h1>
      <p className="mt-2 text-sm italic">Dernière mise à jour&nbsp;: décembre 2026.</p>
      {en && <p lang="en" className="marge-grise note mt-4">This legal notice is published in French only, the language of the service and of its users. In short: the site is run by an individual based in the United States; {PAIEMENT_REEL ? 'paid plans are sold under the terms of sale linked below' : 'it is not on sale (the purchase flow is in test mode)'}; your messages are sent to Anthropic to generate the replies; data is stored in the United States with Supabase and Vercel; from the Account page you can download everything and delete your account. Accounts with no activity for two years are deleted automatically, and demonstration accounts 30 days after their access ends. One thing is kept after deletion: a code calculated from your email address, with the number of free dilemmas started and the date of the last one, for 12 months, so that the free offer is used once per address. If a payment goes wrong, its Stripe reference is also kept for 12 months, so that it can be refunded. Our providers keep their own copies for a time: Anthropic normally deletes messages after 30 days (longer if they are flagged under its usage policy), and Stripe keeps payment records.</p>}

      <h2 className="titre mt-6 text-2xl">Éditeur</h2>
      <p>PhiloDilemme est proposé par Jean-Philippe Chemineau, personne physique résidant aux États-Unis. {!PAIEMENT_REEL && <>Le service n&apos;est pas commercialisé à ce jour&nbsp;: le parcours d&apos;achat fonctionne en mode test et aucune somme réelle n&apos;est demandée ni encaissée. </>} Directeur de la publication&nbsp;: Jean-Philippe Chemineau. Contact&nbsp;: <Contact />.</p>

      <h2 className="titre mt-6 text-2xl">Hébergement</h2>
      <p>Site hébergé par Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis. Base de données et authentification&nbsp;: Supabase Inc.</p>

      <h2 className="titre mt-6 text-2xl">Nature du service</h2>
      <p>PhiloDilemme est un outil d&apos;entraînement à la réflexion philosophique. Les réponses sont générées par une intelligence artificielle et peuvent contenir des erreurs&nbsp;: vérifie les références et les citations dans tes cours. Le service ne remplace pas ton professeur.</p>

      <h2 className="titre mt-6 text-2xl">Données personnelles</h2>
      <p>Responsable du traitement&nbsp;: l&apos;éditeur ci-dessus, qui réside aux États-Unis. Les données sont hébergées aux États-Unis. Données enregistrées&nbsp;: adresse email, mot de passe (chiffré, jamais lisible), les plans et fiches générés (le plan reprend certaines de tes phrases), la date de tes séances, le nombre de tes messages par jour, ta formule et, si tu as passé une commande, ses identifiants chez Stripe. Pour chaque connexion encore ouverte, la date, l&apos;adresse IP et le type de navigateur sont aussi enregistrés, pour la sécurité du compte. Si un paiement pose problème (débit en double, commande sans compte), sa référence chez Stripe est notée pendant 12 mois, même après la suppression du compte, pour pouvoir te rembourser. La conversation en cours est gardée tant que le dilemme n&apos;est pas terminé, y compris d&apos;un jour à l&apos;autre, pour pouvoir la reprendre, puis effacée dès que le plan est enregistré. Ses messages sont transmis à Anthropic pour générer les réponses. Finalités&nbsp;: fournir le service et conserver tes archives. Base légale&nbsp;: exécution du service que tu demandes.</p>
      <p className="mt-2">Prestataires qui traitent tes données&nbsp;: Anthropic (génération des réponses&nbsp;: le texte de tes messages lui est envoyé), Supabase (base de données et connexion), Vercel (hébergement), Resend (envoi des emails de confirmation et de mot de passe) et Google (notre boîte de contact), tous situés aux États-Unis. Si tu passes par la page de paiement, Stripe reçoit ton adresse email et les informations de paiement que tu saisis chez lui&nbsp;; PhiloDilemme ne voit jamais ton numéro de carte. Tes messages ne sont pas vendus.</p>
      <p className="mt-2">Ce que ces prestataires gardent de leur côté&nbsp;: Anthropic efface en principe les messages reçus au bout de 30 jours, mais peut les garder plus longtemps, jusqu&apos;à deux ans, s&apos;ils sont signalés comme contraires à ses règles d&apos;utilisation (<a href="https://privacy.claude.com/en/articles/7996866" className="underline">sa politique, en anglais</a>). Stripe garde la trace des paiements, avec l&apos;adresse email de la commande, pour ses obligations légales. Supprimer ton compte ici n&apos;efface pas ces copies avant ces délais.</p>
      {REP_NOM && REP_EMAIL && (
        <>
          <p className="mt-2">Représentant dans l&apos;Union européenne (article 27 du RGPD)&nbsp;: l&apos;éditeur n&apos;étant pas établi dans l&apos;Union européenne, il a désigné comme représentant {REP_NOM}, établi en France, <a href={`mailto:${REP_EMAIL}`} className="underline">{REP_EMAIL}</a>. Tu peux lui adresser toute question sur tes données personnelles, en plus ou à la place de l&apos;éditeur.</p>
          {en && <p lang="en" className="marge-grise note mt-2">Representative in the European Union (GDPR, Article 27): {REP_NOM}, established in France, <a href={`mailto:${REP_EMAIL}`} className="underline">{REP_EMAIL}</a>. You may contact the representative about your personal data, in addition to or instead of the publisher.</p>}
        </>
      )}
      <p className="mt-2">Durée de conservation&nbsp;: tant que ton compte existe. Un compte resté deux ans sans aucune activité est effacé automatiquement avec tout son contenu&nbsp;; les deux ans ne commencent jamais avant la fin d&apos;un accès payé, et un abonnement en cours n&apos;est jamais effacé. Un compte de démonstration, ouvert par un lien d&apos;invitation, est effacé 30 jours après la fin de son accès. Télécharge tes données avant si tu veux les garder. Depuis la page Compte, tu peux à tout moment télécharger toutes tes données, supprimer un plan, ou supprimer ton compte et tes données, à l&apos;exception décrite ci-dessous et des copies gardées par les prestataires. Tu peux aussi écrire à <Contact />. Droits&nbsp;: accès, rectification, effacement, limitation, opposition, portabilité. En cas de difficulté, tu peux saisir la CNIL (cnil.fr).</p>
      <p className="mt-2">Exception&nbsp;: une empreinte calculée à partir de ton adresse email, le nombre de dilemmes gratuits commencés et la date du dernier sont gardés 12 mois après celui-ci, même si tu supprimes ton compte, pour que l&apos;offre gratuite ne serve qu&apos;une fois par adresse (base légale&nbsp;: intérêt légitime à prévenir les abus). L&apos;empreinte ne permet pas de relire l&apos;adresse, seulement de la reconnaître si elle sert de nouveau.</p>
      <p className="mt-2">Le service est réservé aux personnes de plus de 15 ans (âge du consentement numérique en France).</p>
      <p className="mt-2">Protection des élèves mineurs&nbsp;: l&apos;inscription demande de confirmer avoir plus de 15 ans&nbsp;; chaque séance rappelle que Socrate est une intelligence artificielle&nbsp;; un message qui évoque un danger interrompt la séance et affiche des numéros d&apos;aide&nbsp;; aucune publicité, aucun profilage, aucune revente de données&nbsp;; aucune police, image ou mesure d&apos;audience n&apos;est chargée depuis un service tiers.</p>

      <p className="mt-2">Si tu vas mal&nbsp;: PhiloDilemme n&apos;est pas un service d&apos;écoute. Un message qui évoque un danger pour toi interrompt la séance et affiche des numéros d&apos;aide (3114, gratuit, jour et nuit). PhiloDilemme ne garde pas ce message et ne le signale à personne. S&apos;il a été lu par l&apos;intelligence artificielle, Anthropic peut en garder une copie, comme pour les autres messages (voir plus haut).</p>

      <h2 className="titre mt-6 text-2xl">Vente</h2>
      {PAIEMENT_REEL
        ? <p>Les formules payantes sont vendues aux <Link href="/legal/cgv" className="underline">conditions générales de vente</Link>, en vigueur depuis le 30 décembre 2026.</p>
        : <p>Les <Link href="/legal/cgv" className="underline">conditions générales de vente</Link> sont publiées à l&apos;état de projet. Elles ne s&apos;appliqueront qu&apos;à l&apos;ouverture de la vente.</p>}

      <h2 className="titre mt-6 text-2xl">Cookies</h2>
      <p>Seuls des cookies strictement nécessaires sont utilisés&nbsp;: ceux de ta connexion et, si tu changes de langue, celui qui retient ton choix. Aucun cookie publicitaire ou de mesure d&apos;audience.</p>

      <h2 className="titre mt-6 text-2xl">Propriété intellectuelle</h2>
      <p>Le site, son design et ses contenus sont protégés. Les plans et fiches générés pour toi sont à ta disposition pour tes révisions.</p>
    </main>
  )
}
