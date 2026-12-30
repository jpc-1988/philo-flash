import { EntrerInvitation } from '@/components/EntrerInvitation'

export const metadata = { title: 'PhiloDilemme — invitation', robots: { index: false } }

// Page ouverte par le lien d'invitation (recruteurs). Elle n'est liée depuis aucune page du site.
export default async function Invitation({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  return (
    <main lang="en" className="mx-auto flex max-w-[37rem] flex-col gap-6 px-6 py-12">
      <p className="enseigne">PhiloDilemme</p>
      <h1 className="titre text-4xl">You have been invited to try PhiloDilemme.</h1>
      <p>PhiloDilemme is a Socratic tutor for French high-school students preparing the philosophy essay of the baccalauréat. This link opens a demonstration account for you: no email, no password, full access for a few days. The account and its content are deleted 30 days after that access ends. The interface is in English, and ten dilemmas have been translated so that you can talk with Socrate in English; the other dilemmas are in French, the language of the exam.</p>
      <p lang="fr" className="note">Ce lien ouvre un compte de démonstration&nbsp;: sans email ni mot de passe, avec un accès complet pendant quelques jours. Il est effacé 30 jours après la fin de cet accès.</p>
      <EntrerInvitation code={code} />
    </main>
  )
}
