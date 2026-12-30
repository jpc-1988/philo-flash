'use client'
import type { PlanV3 } from '@/lib/socrate/plan'
import { insecables } from '@/lib/typographie'
import { useLangue, useT } from '@/components/Langue'

export type Plan = PlanV3

const ORIGINE: Record<string, string> = { eleve_seul: 'Cette idée, tu l’as trouvée sans aide.', avec_aide: 'Tu l’as trouvée avec un coup de pouce de Socrate.', apportee_par_socrate: 'Piste apportée par Socrate, que tu as reprise et discutée.' }
const NATURE: Record<string, string> = { fausse: 'elle est fausse', limites: 'elle a des limites', nouvelle_solution: 'nouvelle solution', amelioration: 'réponse 1 améliorée' }
const ORIGINE_EN: Record<string, string> = { eleve_seul: 'You found this idea on your own.', avec_aide: 'You found it with a nudge from Socrate.', apportee_par_socrate: 'A lead brought by Socrate, which you took up and discussed.' }
const NATURE_EN: Record<string, string> = { fausse: 'it is false', limites: 'it has limits', nouvelle_solution: 'new solution', amelioration: 'answer 1 improved' }
const CHIFFRES = ['I', 'II', 'III']

// Le plan est composé comme une table des matières : filets fins, chiffres romains, aucune carte.
export function PlanView({ plan: brut }: { plan: Plan }) {
  const plan = insecables(brut)
  const pd = plan.plan_dissertation
  const t = useT(), en = useLangue() === 'en'
  const nature = (n: string) => (en ? NATURE_EN : NATURE)[n]
  return (
    <div className="mt-8 flex flex-col gap-5">
      <div className="marge">
        <p className="enseigne mb-3">{t('Ton plan', 'Your outline')}</p>
        <h2 className="titre text-[1.5rem]">{pd.problematique}</h2>
      </div>
      {pd.parties.map((p, i) => (
        <div key={i} className="bloc grid grid-cols-[2.4rem_minmax(0,1fr)]">
          <span className="titre vert text-[1.15rem] leading-[1.5]">{CHIFFRES[i] ?? i + 1}</span>
          <div>
            <p className="note">{p.label}{p.phrase_eleve && nature(p.nature) ? ` (${nature(p.nature)})` : ''}</p>
            {p.role && p.titre && <h3 className="titre text-[1.25rem]">{p.titre}</h3>}
            {p.phrase_eleve ? (
              <>
                {/* v4 (plan avec « origine ») : la phrase de l'élève n'est affichée qu'en partie 3 (sa réponse finale, travaillée au bilan), pas en parties 1 et 2 (décision de JP). Elle reste vérifiée mot pour mot côté serveur. */}
                {(!(p.origine && p.exemple) || i === 2) && !p.citation_inexacte && <p className="mt-1"><i>{p.origine ? t('Ce que tu as dit :', 'What you said:') : p.proposee ? t('Ce que je t’ai proposé et que tu as gardé :', 'What I suggested and you kept:') : t('Ta phrase :', 'Your sentence:')}</i> «&nbsp;{p.phrase_eleve}&nbsp;»</p>}
                {p.exemple && <p className="mt-2"><i>{p.origine ? t('Ton idée, rédigée pour ta copie :', 'Your idea, written up for your essay:') : t('Exemple de formulation pour ta copie :', 'Example wording for your essay:')}</i> {p.exemple}</p>}
                {p.role && <p className="mt-2"><i>{t('Dans ta dissertation :', 'In your essay:')}</i> {p.role}</p>}
                {p.origine && <p className="note mt-2">{(en ? ORIGINE_EN : ORIGINE)[p.origine]}</p>}
              </>
            ) : <p className="mt-1 italic">{t('Pas abordée dans la séance : à toi de la formuler.', 'Not reached in the session: yours to write.')}</p>}
            {p.auteur && p.auteur !== '—' && <p className="note mt-1">{t('Auteur rencontré :', 'Author met:')} {p.auteur}</p>}
          </div>
        </div>
      ))}
      <div className="bloc">
        <h3 className="titre text-[1.25rem]">{t('Ce qu’attend le correcteur', 'What the examiner expects')}</h3>
        <p className="mt-1">{plan.exigence_bac}</p>
      </div>
      <div className="bloc">
        <h3 className="titre text-[1.25rem]">{t('Ton chemin', 'Your path')}</h3>
        {/* Mises au propre par le modèle : sans guillemets, ce ne sont pas ses mots exacts. */}
        {plan.pensee_avant && <p className="mt-1"><i>{t('Je pensais :', 'I used to think:')}</i> {plan.pensee_avant}</p>}
        {plan.pensee_apres && <p><i>{t('Maintenant je pense :', 'Now I think:')}</i> {plan.pensee_apres}</p>}
        {plan.declic && <p><i>{t('Ce qui m’a aidé à passer de l’une à l’autre :', 'What helped me move from one to the other:')}</i> {plan.declic}</p>}
        <p className="mt-2">{plan.point_fort}</p>
        <p>{plan.point_a_travailler}</p>
      </div>
      {plan.fiches_philosophes.length > 0 && <h3 className="titre bloc text-[1.5rem]">{t('Les philosophes rencontrés', 'The philosophers you met')}</h3>}
      {plan.fiches_philosophes.map((f, i) => (
        <div key={i} className="marge">
          <p className="enseigne">{f.nom}</p>
          <p className="titre vert mt-2 text-[1.2rem]">{f.these_dans_discussion}</p>
          <p className="mt-2"><i>{t('Contexte et raisonnement :', 'Context and reasoning:')}</i> {f.contextualisation}</p>
          <p className="mt-1"><i>{t('Dans ta copie :', 'In your essay:')}</i> {f.comment_utiliser}</p>
        </div>
      ))}
    </div>
  )
}
