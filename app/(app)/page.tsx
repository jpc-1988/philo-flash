import Link from 'next/link'
import { TitreDilemme } from '@/components/TitreDilemme'
import { dilemmePour, trouverDilemmeParId } from '@/lib/getDilemmeduJour'
import { createClient } from '@/lib/supabase/server'
import { traduction } from '@/lib/langue-serveur'
import { GRATUITES, type EtatAcces } from '@/lib/offres'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data } = await supabase.rpc('etat_acces', { p_gratuites: GRATUITES })
  const etat = data as EtatAcces | null
  const { l, t } = await traduction()
  // Un dilemme commencé reste affiché tant qu'il n'est pas terminé, même les jours suivants.
  // Sinon : un dilemme tiré au hasard pour cet élève parmi ceux qu'il n'a pas encore traités (lib/getDilemmeduJour.ts).
  const fait = etat?.aujourdhui?.terminee
  const enCours = !!etat?.aujourdhui && !fait
  const d = (etat?.aujourdhui && trouverDilemmeParId(etat.aujourdhui.dilemme_id)) || dilemmePour(user?.id ?? '', etat?.faits ?? [])
  const bloque = !!etat && !etat.acces && etat.gratuites_restantes === 0 && !etat.aujourdhui

  if (!d) return (
    <div className="marge">
      <p className="enseigne mb-5">Philo Flash</p>
      <h1 className="titre text-[1.7rem]">{t('Tu as traité tous les dilemmes.', 'You have worked through every dilemma.')}</h1>
      <p className="mt-4">{t('Tes plans et tes fiches t’attendent dans tes archives.', 'Your outlines and author notes are waiting in your archive.')}</p>
      <Link href="/archives" className="bouton mt-4">{t('Ouvrir mes archives', 'Open my archive')}</Link>
    </div>
  )

  return (
    <div className="marge">
      <p className="enseigne mb-5">Philo Flash</p>
      <div lang="fr"><TitreDilemme texte={d.texte} /></div>
      <div className="mt-6">
        {fait ? (
          <>
            <p>{t('Tu as fait ton dilemme du jour. Le prochain arrive demain.', 'You have done today’s dilemma. The next one comes tomorrow.')}</p>
            <Link href="/archives" className="bouton mt-4">{t('Relire mon plan', 'Read my outline again')}</Link>
          </>
        ) : bloque ? (
          <>
            <p>{l === 'en' ? `You have used your ${GRATUITES} free dilemmas. To keep practising every day, choose a plan.` : `Tu as utilisé tes ${GRATUITES} dilemmes gratuits. Pour continuer à t’entraîner chaque jour, choisis une formule.`}</p>
            <Link href="/tarifs" className="bouton mt-4">{t('Voir les formules', 'See the plans')}</Link>
          </>
        ) : (
          <>
            <Link href={`/chat?id=${d.id}`} className="bouton">
              {enCours ? t('Reprendre mon dilemme', 'Resume my dilemma') : t('Donner ma première réponse', 'Give my first answer')}
            </Link>
            <p className="note mt-4">{enCours ? t('Tu retrouves la discussion là où tu l’avais laissée. Le dilemme suivant arrive quand celui-ci est terminé.', 'You pick the discussion up where you left it. The next dilemma comes once this one is finished.') : t('Une discussion avec Socrate. À la fin, tu repars avec ton plan en trois parties.', 'A discussion with Socrate, in French. At the end you leave with your three-part outline.')}</p>
          </>
        )}
      </div>
      <p className="note mt-6">
        {l === 'en' ? (enCours ? 'Your dilemma in progress.' : 'Today’s dilemma.') : `${enCours ? 'Ton dilemme en cours' : 'Le dilemme du jour'}, sur ${d.notion.toLowerCase()}.`}{' '}
        {etat && !etat.acces && !bloque && (
          <>
            {etat.gratuites_restantes > 0 ? (l === 'en' ? `You have ${etat.gratuites_restantes} free dilemma${etat.gratuites_restantes > 1 ? 's' : ''} left.` : `Il te reste ${etat.gratuites_restantes} dilemme${etat.gratuites_restantes > 1 ? 's' : ''} gratuit${etat.gratuites_restantes > 1 ? 's' : ''}.`) : t('C’est ton dernier dilemme gratuit.', 'This is your last free dilemma.')}{' '}
            <Link href="/tarifs">{t('Voir les formules', 'See the plans')}</Link>
          </>
        )}
      </p>
    </div>
  )
}
