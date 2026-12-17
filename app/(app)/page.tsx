import Link from 'next/link'
import { TitreDilemme } from '@/components/TitreDilemme'
import { getDilemmeduJour } from '@/lib/getDilemmeduJour'
import { createClient } from '@/lib/supabase/server'
import { GRATUITES, type EtatAcces } from '@/lib/offres'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const supabase = await createClient()
  const { data } = await supabase.rpc('etat_acces', { p_gratuites: GRATUITES })
  const etat = data as EtatAcces | null
  const d = getDilemmeduJour()
  const fait = etat?.aujourdhui?.terminee
  const autre = etat?.aujourdhui && !fait && etat.aujourdhui.dilemme_id !== d.id
  const bloque = !!etat && !etat.acces && etat.gratuites_restantes === 0 && !etat.aujourdhui

  return (
    <div className="marge">
      <p className="enseigne mb-5">Philo Flash</p>
      <TitreDilemme texte={d.texte} />
      <div className="mt-6">
        {fait ? (
          <>
            <p>Tu as fait ton dilemme du jour. Le prochain arrive demain.</p>
            <Link href="/archives" className="lien lien-fort mt-2">Relire mon plan</Link>
          </>
        ) : bloque ? (
          <>
            <p>Tu as utilisé tes {GRATUITES} dilemmes gratuits. Pour continuer à t&apos;entraîner chaque jour, choisis une formule.</p>
            <Link href="/tarifs" className="lien lien-fort mt-2">Voir les formules</Link>
          </>
        ) : (
          <>
            <Link href={`/chat?id=${autre ? etat!.aujourdhui!.dilemme_id : d.id}`} className="lien lien-fort">
              {etat?.aujourdhui ? 'Reprendre mon dilemme' : 'Donner ma première réponse'}
            </Link>
            <p className="note">Une discussion avec Socrate. À la fin, tu repars avec ton plan en trois parties.</p>
          </>
        )}
      </div>
      <p className="note mt-6">
        Le dilemme du jour, sur {d.notion.toLowerCase()}.{' '}
        {etat && !etat.acces && !bloque && (
          <>
            {etat.gratuites_restantes > 0 ? `Il te reste ${etat.gratuites_restantes} dilemme${etat.gratuites_restantes > 1 ? 's' : ''} gratuit${etat.gratuites_restantes > 1 ? 's' : ''}.` : 'C’est ton dernier dilemme gratuit.'}{' '}
            <Link href="/tarifs">Voir les formules</Link>
          </>
        )}
      </p>
    </div>
  )
}
