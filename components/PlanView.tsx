import type { PlanV3 } from '@/lib/socrate/plan'

export type Plan = PlanV3

const ORIGINE: Record<string, string> = { eleve_seul: 'Cette idée, tu l’as trouvée seul.', avec_aide: 'Tu l’as trouvée avec un coup de pouce de Socrate.', apportee_par_socrate: 'Piste apportée par Socrate, que tu as reprise et discutée.' }
const NATURE: Record<string, string> = { fausse: 'elle est fausse', limites: 'elle a des limites', nouvelle_solution: 'nouvelle solution', amelioration: 'réponse 1 améliorée' }
const CHIFFRES = ['I', 'II', 'III']

// Le plan est composé comme une table des matières : filets fins, chiffres romains, aucune carte.
export function PlanView({ plan }: { plan: Plan }) {
  const pd = plan.plan_dissertation
  return (
    <div className="mt-8 flex flex-col gap-5">
      <div className="marge">
        <p className="enseigne mb-3">Ton plan</p>
        <h2 className="titre text-[1.5rem]">{pd.problematique}</h2>
      </div>
      {pd.parties.map((p, i) => (
        <div key={i} className="bloc grid grid-cols-[2.4rem_minmax(0,1fr)]">
          <span className="titre vert text-[1.15rem] leading-[1.5]">{CHIFFRES[i] ?? i + 1}</span>
          <div>
            <p className="note">{p.label}{NATURE[p.nature] ? ` (${NATURE[p.nature]})` : ''}</p>
            {p.role && p.titre && <h3 className="titre text-[1.25rem]">{p.titre}</h3>}
            {p.phrase_eleve ? (
              <>
                {/* v4 (plan avec « origine ») : la phrase de l'élève n'est affichée qu'en partie 3 (sa réponse finale, travaillée au bilan), pas en parties 1 et 2 (décision de JP). Elle reste vérifiée mot pour mot côté serveur. */}
                {(!(p.origine && p.exemple) || i === 2) && <p className="mt-1"><i>{p.origine ? 'Ce que tu as dit :' : p.proposee ? 'Ce que je t’ai proposé et que tu as gardé :' : 'Ta phrase :'}</i> « {p.phrase_eleve} »</p>}
                {p.exemple && <p className="mt-2"><i>{p.origine ? 'Ton idée, rédigée pour ta copie :' : 'Exemple de formulation pour ta copie :'}</i> {p.exemple}</p>}
                {p.role && <p className="mt-2"><i>Dans ta dissertation :</i> {p.role}</p>}
                {p.origine && <p className="note mt-2">{ORIGINE[p.origine]}</p>}
              </>
            ) : <p className="mt-1 italic">Pas abordée dans la séance : à toi de la formuler.</p>}
            {p.auteur && p.auteur !== '—' && <p className="note mt-1">Auteur rencontré : {p.auteur}</p>}
          </div>
        </div>
      ))}
      <div className="bloc">
        <h3 className="titre text-[1.25rem]">Ce qu&apos;attend le correcteur</h3>
        <p className="mt-1">{plan.exigence_bac}</p>
      </div>
      <div className="bloc">
        <h3 className="titre text-[1.25rem]">Ton chemin</h3>
        <p className="mt-1"><i>Je pensais :</i> « {plan.pensee_avant} »</p>
        <p><i>Maintenant je pense :</i> « {plan.pensee_apres} »</p>
        {plan.declic && <p><i>Ce qui m&apos;a aidé à passer de l&apos;une à l&apos;autre :</i> « {plan.declic} »</p>}
        <p className="mt-2">{plan.point_fort}</p>
        <p>{plan.point_a_travailler}</p>
      </div>
      {plan.fiches_philosophes.length > 0 && <h3 className="titre bloc text-[1.5rem]">Les philosophes rencontrés</h3>}
      {plan.fiches_philosophes.map((f, i) => (
        <div key={i} className="marge">
          <p className="enseigne">{f.nom}</p>
          <p className="titre vert mt-2 text-[1.2rem]">{f.these_dans_discussion}</p>
          <p className="mt-2"><i>Contexte et raisonnement :</i> {f.contextualisation}</p>
          <p className="mt-1"><i>Dans ta copie :</i> {f.comment_utiliser}</p>
        </div>
      ))}
    </div>
  )
}
