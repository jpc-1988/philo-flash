import Link from 'next/link'
import { langue } from '@/lib/langue-serveur'
import { GRATUITES, NB_DILEMMES, offres, PAIEMENT_REEL, paliersEnClair } from '@/lib/offres'

// Tant que la vente réelle n'est pas ouverte (lib/offres.ts), le texte s'annonce comme un projet. Ouverte le 30 décembre 2026.
export const metadata = { title: `Conditions générales de vente${PAIEMENT_REEL ? '' : ' (projet)'} — PhiloDilemme`, description: 'Conditions de vente des formules payantes de PhiloDilemme : prix, durée, résiliation, droit de rétractation.' }

const A = ({ children }: { children: React.ReactNode }) => <mark className="bg-yellow-200">{children}</mark>
const EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL
const Contact = () => EMAIL ? <a href={`mailto:${EMAIL}`} className="underline">{EMAIL}</a> : <A>[email de contact]</A>
// Coordonnées du vendeur : réglées dans Vercel, pour ne pas les écrire dans le code.
const ADRESSE = process.env.NEXT_PUBLIC_VENDEUR_ADRESSE?.trim()
const TELEPHONE = process.env.NEXT_PUBLIC_VENDEUR_TELEPHONE?.trim()
const MARCHAND = process.env.STRIPE_MANAGED_PAYMENTS === '1' // même variable que la commande (app/api/paiement/session)
const H = ({ children }: { children: React.ReactNode }) => <h2 className="titre mt-6 text-2xl">{children}</h2>

// PROJET rédigé sans juriste : à faire relire par un avocat français avant toute vente réelle.
// Les passages surlignés sont à compléter par JP. Points à faire vérifier en priorité : articles 6, 7, 8 et 11.
export default async function CGV() {
  const [mensuel, pack] = offres()
  const en = (await langue()) === 'en'
  return (
    <main lang="fr" className="mx-auto max-w-2xl px-5 py-10 text-[15px] leading-relaxed">
      <Link href="/legal" className="lien note">← Mentions légales</Link>
      <h1 className="titre mt-4 text-3xl">Conditions générales de vente</h1>
      {PAIEMENT_REEL ? <>
        <p className="mt-2 text-sm italic">En vigueur depuis le 30 décembre 2026.</p>
        {en && <p lang="en" className="marge-grise note mt-4">These terms of sale are published in French only, the language of the service and of its users. They apply to every order placed on this site.</p>}
      </> : <>
        {en && <p lang="en" className="marge-grise note mt-4">These terms of sale are a draft, published in French only. They will apply only when the service goes on sale.</p>}
        <p className="marge-grise note mt-3"><b>Projet, non applicable à ce jour.</b> PhiloDilemme fonctionne en mode test&nbsp;: aucune somme réelle n&apos;est demandée ni encaissée. Ce texte décrit les règles prévues pour l&apos;ouverture de la vente. Il n&apos;a pas encore été relu par un juriste.</p>
      </>}

      <H>1. Vendeur</H>
      <p>Jean-Philippe Chemineau, entrepreneur individuel, {ADRESSE || <A>[adresse postale]</A>}{ADRESSE ? '' : ', États-Unis'}. Contact&nbsp;: <Contact />, {TELEPHONE || <A>[téléphone]</A>}.</p>

      <H>2. Objet</H>
      <p>PhiloDilemme est un service en ligne d&apos;entraînement à la dissertation de philosophie&nbsp;: un dilemme par jour, discuté avec un tuteur fondé sur une intelligence artificielle, puis un plan et des fiches enregistrés dans le compte de l&apos;élève. Les présentes conditions s&apos;appliquent à toute commande passée sur le site par un consommateur.</p>

      <H>3. Formules et prix</H>
      <p>Découverte&nbsp;: {GRATUITES} dilemmes gratuits par adresse email. {mensuel.nom}&nbsp;: {paliersEnClair('mensuel')} TTC {mensuel.periode}, renouvelé chaque mois jusqu&apos;à résiliation&nbsp;; si un prélèvement de renouvellement échoue, l&apos;accès payant est suspendu jusqu&apos;à ce que le paiement aboutisse. {pack.nom}&nbsp;: {paliersEnClair('pack')} (heure de Paris), TTC, {pack.periode}, accès jusqu&apos;au 15 juillet suivant la commande, sans renouvellement. Le prix applicable est celui affiché sur le récapitulatif au moment de la commande&nbsp;; un changement de prix ne modifie pas un abonnement mensuel déjà en cours. Les prix sont indiqués en euros, toutes taxes comprises. Toutes les formules sont limitées à un dilemme par jour. Le service propose {NB_DILEMMES} dilemmes différents, et chacun n&apos;est proposé qu&apos;une fois.</p>

      <H>4. Commande</H>
      <p>La commande se passe en ligne, depuis un compte. Avant de valider, le client voit le récapitulatif de la formule, son prix total et sa durée, et accepte les présentes conditions. Une confirmation est envoyée par email.</p>

      <H>5. Mineurs</H>
      <p>Le service s&apos;adresse à des lycéens de plus de 15 ans. Un élève mineur ne peut commander qu&apos;avec l&apos;accord de son parent ou responsable légal, qui passe la commande avec lui et en assure le paiement.</p>

      <H>6. Paiement</H>
      <p>Le paiement s&apos;effectue par carte bancaire auprès de Stripe. PhiloDilemme ne reçoit ni ne conserve aucun numéro de carte.{MARCHAND && ' La vente est conclue par l’intermédiaire de Link, service de Stripe, qui agit comme revendeur officiel de PhiloDilemme : c’est Link qui encaisse le paiement, applique et reverse la TVA, envoie le reçu et la facture, et dont le nom figure sur le relevé bancaire. Le service lui-même est fourni par le vendeur désigné à l’article 1, qui reste l’interlocuteur pour toute question sur le service, la résiliation ou la rétractation.'} Si un paiement est contesté auprès de la banque, l&apos;accès payant est suspendu jusqu&apos;à la décision et l&apos;abonnement mensuel est arrêté&nbsp;; si la contestation est rejetée, l&apos;accès au pack est rétabli.</p>

      <H>7. Droit de rétractation</H>
      <p>Le client dispose de 14 jours à compter de la commande pour se rétracter, sans donner de motif, en écrivant à <Contact /> ou au moyen du formulaire ci-dessous. S&apos;il a demandé à utiliser le service avant la fin de ce délai, il doit payer la part du service fournie jusqu&apos;à sa rétractation, calculée au prorata. Le remboursement est effectué sous 14 jours, par le moyen de paiement utilisé pour la commande&nbsp;; il met fin à l&apos;accès payant.</p>
      <p className="mt-2 text-sm italic">Formulaire de rétractation&nbsp;: «&nbsp;Je vous notifie par la présente ma rétractation du contrat portant sur la formule [nom], commandée le [date]. Nom, adresse email du compte, date.&nbsp;»</p>

      <H>8. Durée et résiliation</H>
      <p>L&apos;abonnement mensuel est sans engagement. Il se résilie à tout moment, en un clic, depuis la page Compte&nbsp;: l&apos;accès reste ouvert jusqu&apos;à la fin du mois payé, puis aucun prélèvement n&apos;a plus lieu. Le pack prend fin de lui-même à sa date d&apos;échéance.</p>
      <p className="mt-2">Un abonné mensuel peut passer au pack à tout moment depuis la page Compte. L&apos;abonnement mensuel est alors résilié dès le paiement du pack et plus aucun prélèvement mensuel n&apos;a lieu. Le mois en cours, déjà payé, n&apos;est ni remboursé ni déduit du prix du pack&nbsp;; le client en est informé avant de valider la commande.</p>

      <H>9. Disponibilité et nature du service</H>
      <p>Les réponses sont générées par une intelligence artificielle. Elles peuvent contenir des erreurs et ne remplacent ni un professeur ni un cours. PhiloDilemme ne garantit aucun résultat à l&apos;examen. Le service peut être interrompu pour maintenance&nbsp;; une interruption prolongée ouvre droit à un remboursement au prorata.</p>

      <H>10. Garanties légales</H>
      <p>Le client bénéficie de la garantie légale de conformité applicable aux contenus et services numériques, prévue par le code de la consommation, ainsi que de la garantie des vices cachés prévue par le code civil.</p>

      <H>11. Réclamations</H>
      <p>Pour toute question ou réclamation sur le service (accès, séances, plans, résiliation, rétractation), le client écrit à <Contact />.{MARCHAND && <> Pour une question sur un paiement, un reçu, une facture ou un remboursement, il peut aussi s&apos;adresser à Link, par l&apos;intermédiaire de qui la vente est conclue (article 6)&nbsp;: <a href="https://support.link.com/topics/sold-through-link" className="underline">support.link.com</a>. Le reçu envoyé par Link après le paiement indique comment le joindre.</>} Ces démarches sont gratuites et ne privent le client d&apos;aucun des recours prévus par la loi.</p>

      <H>12. Données personnelles</H>
      <p>Voir la page <Link href="/legal" className="underline">Mentions légales et confidentialité</Link>.</p>

      <H>13. Droit applicable</H>
      <p>Le client qui réside en France bénéficie des dispositions protectrices du droit français de la consommation et peut saisir les tribunaux français.</p>
    </main>
  )
}
