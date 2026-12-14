import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { LogoutButton } from '@/components/LogoutButton'
import { BoutonResilier, SupprimerCompte } from '@/components/ActionsCompte'
import { GRATUITES, OFFRES, PAIEMENT_REEL, type EtatAcces } from '@/lib/offres'

export const dynamic = 'force-dynamic'

const jour = (d: string | null) => d ? new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' }) : ''

export default async function ComptePage({ searchParams }: { searchParams: Promise<{ commande?: string }> }) {
  const { commande } = await searchParams
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { count } = await supabase.from('sessions').select('*', { count: 'exact', head: true })
  const { data } = await supabase.rpc('etat_acces', { p_gratuites: GRATUITES })
  const etat = data as EtatAcces | null
  const f = etat?.formule
  const offre = OFFRES.find(o => o.id === f?.plan)

  return (
    <div className="flex flex-col gap-6">
      <h1 className="titre text-3xl font-semibold" style={{ color: '#6B1E2E' }}>Compte</h1>
      {commande === 'ok' && <p className="rounded-xl p-4" style={{ background: '#DCCBB0' }}>Ta formule est active. Bon entraînement !</p>}
      <div className="rounded-xl p-4" style={{ background: '#EDE6D6' }}>
        <p><b>Email :</b> {user?.email}</p>
        <p><b>Plans sauvegardés :</b> {count ?? 0}</p>
      </div>

      <div className="flex flex-col gap-3 rounded-xl p-4" style={{ background: '#EDE6D6' }}>
        <p className="titre text-xl font-semibold">Ma formule</p>
        {etat?.acces && offre ? (
          <>
            <p><b>{offre.nom}</b> · {offre.prix} {offre.periode}{!PAIEMENT_REEL && ' (mode test, rien n’est débité)'}</p>
            {f?.plan === 'pack' && <p>Accès jusqu&apos;au {jour(f.fin)}.</p>}
            {f?.plan === 'mensuel' && f.status === 'active' && <><p>Prochain renouvellement le {jour(f.fin)}.</p><BoutonResilier /></>}
            {f?.plan === 'mensuel' && f.status === 'cancelling' && <p>Abonnement résilié. Ton accès reste ouvert jusqu&apos;au {jour(f.fin)}.</p>}
          </>
        ) : (
          <>
            <p>Découverte : {etat ? `${etat.gratuites_restantes} dilemme${etat.gratuites_restantes > 1 ? 's' : ''} gratuit${etat.gratuites_restantes > 1 ? 's' : ''} restant${etat.gratuites_restantes > 1 ? 's' : ''} sur ${GRATUITES}` : `${GRATUITES} dilemmes gratuits`}.</p>
            <Link href="/tarifs" className="titre self-start rounded-full px-6 py-2 text-lg" style={{ background: '#6B1E2E', color: '#F5F0E8' }}>Voir les formules</Link>
          </>
        )}
      </div>

      <div className="flex flex-col gap-3 rounded-xl p-4" style={{ background: '#EDE6D6' }}>
        <p className="titre text-xl font-semibold">Mes données</p>
        <p className="text-sm">Ta conversation est gardée le temps de la séance, pour que tu puisses la reprendre si tu es interrompu, puis effacée dès que ton plan est enregistré. Ton plan (qui reprend tes phrases) et tes fiches sont gardés jusqu&apos;à ce que tu les supprimes. Pendant la séance, tes messages sont transmis à Anthropic, qui génère les réponses.</p>
        <a href="/api/export" className="self-start text-sm underline" style={{ color: '#8B5E3C' }}>Télécharger toutes mes données</a>
        <SupprimerCompte />
      </div>

      <LogoutButton />
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm" style={{ color: '#8B5E3C' }}>
        <Link href="/legal" className="underline">Mentions légales et confidentialité</Link>
        <Link href="/legal/cgv" className="underline">Conditions générales de vente</Link>
        <Link href="/coulisses" className="underline">Comment c&apos;est construit</Link>
      </div>
    </div>
  )
}
