import Link from 'next/link'
import { TitreDilemme } from '@/components/TitreDilemme'
import { dilemmePour, trouverDilemmeParId } from '@/lib/getDilemmeduJour'
import { createClient } from '@/lib/supabase/server'
import { GRATUITES, type EtatAcces } from '@/lib/offres'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data } = await supabase.rpc('etat_acces', { p_gratuites: GRATUITES })
  const etat = data as EtatAcces | null
  // Un dilemme commencé reste affiché tant qu'il n'est pas terminé, même les jours suivants.
  // Sinon : un dilemme tiré au hasard pour cet élève parmi ceux qu'il n'a pas encore traités (lib/getDilemmeduJour.ts).
  const fait = etat?.aujourdhui?.terminee
  const enCours = !!etat?.aujourdhui && !fait
  const d = (etat?.aujourdhui && trouverDilemmeParId(etat.aujourdhui.dilemme_id)) || dilemmePour(user?.id ?? '', etat?.faits ?? [])
  const bloque = !!etat && !etat.acces && etat.gratuites_restantes === 0 && !etat.aujourdhui

  if (!d) return (
    <div className="marge">
      <p className="enseigne mb-5">Philo Flash</p>
      <h1 className="titre text-[1.7rem]">Tu as traité tous les dilemmes.</h1>
      <p className="mt-4">Tes plans et tes fiches t&apos;attendent dans tes archives.</p>
      <Link href="/archives" className="bouton mt-4">Ouvrir mes archives</Link>
    </div>
  )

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
