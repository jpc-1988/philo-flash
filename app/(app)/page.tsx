import Link from 'next/link'
import { OwlLogo } from '@/components/OwlLogo'
import { getDilemmeduJour } from '@/lib/getDilemmeduJour'
import { createClient } from '@/lib/supabase/server'
import { GRATUITES, type EtatAcces } from '@/lib/offres'

export const dynamic = 'force-dynamic'

const bouton = 'titre block w-full rounded-full px-7 py-4 text-center text-lg'
const plein = { background: '#6B1E2E', color: '#F5F0E8' }

export default async function HomePage() {
  const supabase = await createClient()
  const { data } = await supabase.rpc('etat_acces', { p_gratuites: GRATUITES })
  const etat = data as EtatAcces | null
  const d = getDilemmeduJour()
  const fait = etat?.aujourdhui?.terminee
  const autre = etat?.aujourdhui && !fait && etat.aujourdhui.dilemme_id !== d.id
  const bloque = !!etat && !etat.acces && etat.gratuites_restantes === 0 && !etat.aujourdhui

  return (
    <div className="flex flex-col items-center gap-7 text-center">
      <OwlLogo size={72} />
      <h1 className="titre text-4xl font-semibold" style={{ color: '#6B1E2E' }}>Philo Flash</h1>
      <div className="w-full rounded-xl p-5" style={{ background: '#EDE6D6' }}>
        <p className="titre text-sm uppercase tracking-wide" style={{ color: '#8B5E3C' }}>Le dilemme du jour · {d.notion}</p>
        <p className="titre mt-1 text-2xl font-semibold" style={{ color: '#6B1E2E' }}>{d.texte}</p>
      </div>
      {fait ? (
        <>
          <p className="titre text-xl">Tu as fait ton dilemme du jour. Le prochain arrive demain.</p>
          <Link href="/archives" className={bouton} style={plein}>Relire mon plan</Link>
        </>
      ) : bloque ? (
        <>
          <p className="titre text-xl">Tu as utilisé tes {GRATUITES} dilemmes gratuits. Pour continuer à t&apos;entraîner chaque jour, choisis une formule.</p>
          <Link href="/tarifs" className={bouton} style={plein}>Voir les formules</Link>
        </>
      ) : (
        <>
          <Link href={`/chat?id=${autre ? etat!.aujourdhui!.dilemme_id : d.id}`} className={bouton} style={plein}>
            {etat?.aujourdhui ? 'Recommencer mon dilemme' : 'Donner ma première réponse'}
          </Link>
          <p className="text-sm" style={{ color: '#8B5E3C' }}>Dix minutes avec Socrate. À la fin, tu repars avec ton plan en trois parties.</p>
        </>
      )}
      {etat && !etat.acces && !bloque && (
        <p className="text-sm" style={{ color: '#8B5E3C' }}>
          {etat.gratuites_restantes > 0 ? `Il te reste ${etat.gratuites_restantes} dilemme${etat.gratuites_restantes > 1 ? 's' : ''} gratuit${etat.gratuites_restantes > 1 ? 's' : ''}.` : 'C’est ton dernier dilemme gratuit.'}{' '}
          <Link href="/tarifs" className="underline">Voir les formules</Link>
        </p>
      )}
    </div>
  )
}
