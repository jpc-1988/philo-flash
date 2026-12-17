import Link from 'next/link'
import { TitreDilemme } from '@/components/TitreDilemme'
import { dilemmePour, getDilemmeduJour, trouverDilemmeParId } from '@/lib/getDilemmeduJour'
import { createClient } from '@/lib/supabase/server'
import { GRATUITES, type EtatAcces } from '@/lib/offres'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const supabase = await createClient()
  const { data } = await supabase.rpc('etat_acces', { p_gratuites: GRATUITES })
  const etat = data as EtatAcces | null
  // Un dilemme commencé reste affiché tant qu'il n'est pas terminé, même les jours suivants.
  // Sinon : le dilemme du jour, ou le suivant de la liste si l'élève l'a déjà fait.
  const fait = etat?.aujourdhui?.terminee
  const enCours = !!etat?.aujourdhui && !fait
  const d = (etat?.aujourdhui && trouverDilemmeParId(etat.aujourdhui.dilemme_id)) || dilemmePour(etat?.faits ?? []) || getDilemmeduJour()
  const bloque = !!etat && !etat.acces && etat.gratuites_restantes === 0 && !etat.aujourdhui

  return (
    <div className="marge">
      <p className="enseigne mb-5">Philo Flash</p>
      <TitreDilemme texte={d.texte} />
      <div className="mt-6">
        {fait ? (
          <>
            <p>Tu as fait ton dilemme du jour. Le prochain arrive demain.</p>
            <Link href="/archives" className="bouton mt-4">Relire mon plan</Link>
          </>
        ) : bloque ? (
          <>
            <p>Tu as utilisé tes {GRATUITES} dilemmes gratuits. Pour continuer à t&apos;entraîner chaque jour, choisis une formule.</p>
            <Link href="/tarifs" className="bouton mt-4">Voir les formules</Link>
          </>
        ) : (
          <>
            <Link href={`/chat?id=${d.id}`} className="bouton">
              {enCours ? 'Reprendre mon dilemme' : 'Donner ma première réponse'}
            </Link>
            <p className="note mt-4">{enCours ? 'Tu retrouves la discussion là où tu l’avais laissée. Le dilemme suivant arrive quand celui-ci est terminé.' : 'Une discussion avec Socrate. À la fin, tu repars avec ton plan en trois parties.'}</p>
          </>
        )}
      </div>
      <p className="note mt-6">
        {enCours ? 'Ton dilemme en cours' : 'Le dilemme du jour'}, sur {d.notion.toLowerCase()}.{' '}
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
