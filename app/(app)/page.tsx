import Link from 'next/link'
import { TitreDilemme } from '@/components/TitreDilemme'
import { dilemmePour, trouverDilemmeParId } from '@/lib/getDilemmeduJour'
import { createClient } from '@/lib/supabase/server'
import { traduction } from '@/lib/langue-serveur'
import { GRATUITES, type EtatAcces } from '@/lib/offres'
import { dilemmeAnglais, IDS_ANGLAIS } from '@/lib/socrate4/anglais'

export const dynamic = 'force-dynamic'

const graineInvite = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7)

export default async function HomePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('connexion illisible') // le middleware a déjà écarté les visiteurs : Supabase ne répond pas
  const { data, error } = await supabase.rpc('etat_acces', { p_gratuites: GRATUITES })
  if (error) throw error // sinon la page proposerait un nouveau dilemme à un élève qui en a un en cours
  const etat = data as EtatAcces | null
  const { l, t } = await traduction()
  // Un dilemme commencé reste affiché tant qu'il n'est pas terminé, même les jours suivants.
  // Sinon : un dilemme tiré au hasard pour cet élève parmi ceux qu'il n'a pas encore traités (lib/getDilemmeduJour.ts).
  const fait = etat?.aujourdhui?.terminee
  const ouvert = !!etat?.aujourdhui && !fait
  // Dilemme ouvert mais sans conversation gardée (séance arrêtée par la sécurité) : on ne promet pas de la retrouver.
  const { data: gardee } = ouvert ? await supabase.from('seances_en_cours').select('dilemme_id').maybeSingle() : { data: null }
  const enCours = ouvert && gardee?.dilemme_id === etat?.aujourdhui?.dilemme_id
  // Compte invité qui lit le site en anglais : on lui propose d'abord les dilemmes traduits, où Socrate répond en anglais.
  const faits = etat?.faits ?? []
  const invite = !!etat?.invite && l === 'en'
  const traduitLibre = invite ? IDS_ANGLAIS.map(i => trouverDilemmeParId(i)).filter((x): x is NonNullable<typeof x> => !!x && !faits.includes(x.id)) : []
  const pourInvite = traduitLibre.length ? traduitLibre[graineInvite(user.id) % traduitLibre.length] : null
  const d = (etat?.aujourdhui && trouverDilemmeParId(etat.aujourdhui.dilemme_id)) || pourInvite || dilemmePour(user.id, faits)
  const en = invite && d ? dilemmeAnglais(d.id) : undefined
  const bloque = !!etat && !etat.acces && etat.gratuites_restantes === 0 && !etat.aujourdhui

  if (!d) return (
    <div className="marge">
      <p className="enseigne mb-5">PhiloDilemme</p>
      <h1 className="titre text-[1.7rem]">{t('Tu as traité tous les dilemmes.', 'You have worked through every dilemma.')}</h1>
      <p className="mt-4">{t('Tes plans et tes fiches t’attendent dans tes archives.', 'Your outlines and author notes are waiting in your archive.')}</p>
      <Link href="/archives" className="bouton mt-4">{t('Ouvrir mes archives', 'Open my archive')}</Link>
    </div>
  )

  return (
    <div className="marge">
      <p className="enseigne mb-5">PhiloDilemme</p>
      <div lang={en ? 'en' : 'fr'}><TitreDilemme texte={(en ?? d).texte} /></div>
      <div className="mt-6">
        {fait ? (
          <>
            <p>{t('Tu as fait ton dilemme du jour. Le prochain arrive demain.', 'You have done today’s dilemma. The next one comes tomorrow.')}</p>
            <Link href="/archives" className="bouton mt-4">{t('Relire mon plan', 'Read my outline again')}</Link>
          </>
        ) : bloque ? (
          <>
            <p>{etat.adresse_deja_servie ? t('Les dilemmes gratuits ont déjà été utilisés avec cette adresse, sur un autre compte. Pour continuer à t’entraîner chaque jour, choisis une formule.', 'The free dilemmas have already been used with this address, on another account. To keep practising every day, choose a plan.') : l === 'en' ? `You have used your ${GRATUITES} free dilemmas. To keep practising every day, choose a plan.` : `Tu as utilisé tes ${GRATUITES} dilemmes gratuits. Pour continuer à t’entraîner chaque jour, choisis une formule.`}</p>
            <Link href="/tarifs" className="bouton mt-4">{t('Voir les formules', 'See the plans')}</Link>
          </>
        ) : (
          <>
            <Link href={`/chat?id=${d.id}`} className="bouton">
              {enCours ? t('Reprendre mon dilemme', 'Resume my dilemma') : ouvert ? t('Recommencer ce dilemme', 'Start this dilemma again') : t('Donner ma première réponse', 'Give my first answer')}
            </Link>
            <p className="note mt-4">{enCours ? t('Tu retrouves la discussion là où tu l’avais laissée. Le dilemme suivant arrive quand celui-ci est terminé.', 'You pick the discussion up where you left it. The next dilemma comes once this one is finished.') : t('Une discussion avec Socrate. À la fin, tu repars avec ton plan en trois parties.', en ? 'A discussion with Socrate, in English. At the end you leave with your three-part outline.' : 'A discussion with Socrate, in French. At the end you leave with your three-part outline.')}</p>
          </>
        )}
      </div>
      <p className="note mt-6">
        {l === 'en' ? (enCours ? 'Your dilemma in progress.' : en ? `A dilemma on ${en.notion.toLowerCase()}. Ten dilemmas are available in English; the others are in French.` : 'Today’s dilemma.') : `${enCours ? 'Ton dilemme en cours' : 'Le dilemme du jour'}, sur ${d.notion.toLowerCase()}.`}{' '}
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
