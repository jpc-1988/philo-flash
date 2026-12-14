import type { PlanV3 } from '@/lib/socrate/plan'

export type Plan = PlanV3

const box = 'rounded-xl p-4'
const COLORS = ['#EDE6D6', '#E6D9C3', '#DCCBB0']
const ORIGINE: Record<string, string> = { eleve_seul: 'Cette idée, tu l’as trouvée seul.', avec_aide: 'Tu l’as trouvée avec un coup de pouce de Socrate.', apportee_par_socrate: 'Piste apportée par Socrate, que tu as reprise et discutée.' }
const NATURE: Record<string, string> = { fausse: 'elle est fausse', limites: 'elle a des limites', nouvelle_solution: 'nouvelle solution', amelioration: 'réponse 1 améliorée' }

export function PlanView({ plan }: { plan: Plan }) {
  const pd = plan.plan_dissertation
  return (
    <div className="flex flex-col gap-4">
      <h2 className="titre text-2xl font-semibold" style={{ color: '#6B1E2E' }}>📋 Ton plan de dissertation</h2>
      <div className={box} style={{ background: '#EDE6D6' }}>
        <p className="titre text-lg font-semibold">Problématique</p>
        <p>{pd.problematique}</p>
      </div>
      {pd.parties.map((p, i) => (
        <div key={i} className={box} style={{ background: COLORS[i] }}>
          <p className="titre text-lg font-semibold">{p.label}{NATURE[p.nature] ? ` (${NATURE[p.nature]})` : ''}</p>
          {p.role && p.titre && <p className="titre text-xl font-semibold" style={{ color: '#6B1E2E' }}>{p.titre}</p>}
          {p.phrase_eleve ? (
            <>
              {/* v4 (plan avec « origine ») : la phrase de l'élève n'est affichée qu'en partie 3 (sa réponse finale, travaillée au bilan), pas en parties 1 et 2 (décision de JP). Elle reste vérifiée mot pour mot côté serveur. */}
              {(!(p.origine && p.exemple) || i === 2) && <p className="mt-1"><b>{p.origine ? 'Ce que tu as dit :' : p.proposee ? 'Ce que je t’ai proposé et que tu as gardé :' : 'Ta phrase :'}</b> « {p.phrase_eleve} »</p>}
              {p.exemple && <p className="mt-2"><b>{p.origine ? 'Ton idée, rédigée pour ta copie :' : 'Exemple de formulation pour ta copie :'}</b> {p.exemple}</p>}
              {p.role && <p className="mt-2"><b>Dans ta dissertation :</b> {p.role}</p>}
              {p.origine && <p className="mt-2 text-sm" style={{ color: '#8B5E3C' }}>{ORIGINE[p.origine]}</p>}
            </>
          ) : <p className="mt-1 italic">Pas abordée dans la séance : à toi de la formuler.</p>}
          {p.auteur && p.auteur !== '—' && <p className="mt-1 text-sm" style={{ color: '#8B5E3C' }}>Auteur rencontré : {p.auteur}</p>}
        </div>
      ))}
      <div className={box} style={{ background: '#6B1E2E', color: '#F5F0E8' }}>
        <p className="titre text-lg font-semibold">🎯 Ce qu&apos;attend le correcteur</p>
        <p>{plan.exigence_bac}</p>
      </div>
      <div className={box} style={{ background: '#EDE6D6' }}>
        <p><b>Je pensais :</b> « {plan.pensee_avant} »</p>
        <p><b>Maintenant je pense :</b> « {plan.pensee_apres} »</p>
        {plan.declic && <p><b>Ce qui m&apos;a aidé à passer de l&apos;une à l&apos;autre :</b> « {plan.declic} »</p>}
        <p className="mt-2">{plan.point_fort}</p>
        <p>{plan.point_a_travailler}</p>
      </div>
      {plan.fiches_philosophes.length > 0 && <h3 className="titre text-xl font-semibold" style={{ color: '#6B1E2E' }}>Les philosophes rencontrés</h3>}
      {plan.fiches_philosophes.map((f, i) => (
        <div key={i} className={box} style={{ background: '#EDE6D6' }}>
          <p className="titre text-lg font-semibold">{f.nom}</p>
          <p><b>Sa thèse :</b> {f.these_dans_discussion}</p>
          <p><b>Contexte et raisonnement :</b> {f.contextualisation}</p>
          <p><b>Dans ta copie :</b> {f.comment_utiliser}</p>
        </div>
      ))}
    </div>
  )
}
