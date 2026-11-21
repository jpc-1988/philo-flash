export type Plan = {
  pensee_avant: string; pensee_apres: string; point_fort: string; point_a_travailler: string; exigence_bac: string
  plan_dissertation: { problematique: string; parties: { titre: string; nature?: string; argument: string; auteur: string }[] }
  fiches_philosophes: { nom: string; these_dans_discussion: string; contextualisation: string; comment_utiliser: string }[]
}

const box = 'rounded-xl p-4'
const COLORS = ['#EDE6D6', '#E6D9C3', '#DCCBB0']
const LABELS = ['Partie 1 — Ta réponse simple', 'Partie 2 — Pourquoi elle ne suffit pas', 'Partie 3 — Ta réponse finale']
const NATURE: Record<string, string> = { fausse: 'elle est fausse', limites: 'elle a des limites', nouvelle_solution: 'nouvelle solution', amelioration: 'réponse 1 améliorée' }

export function PlanView({ plan }: { plan: Plan }) {
  return (
    <div className="flex flex-col gap-4">
      <h2 className="titre text-2xl font-semibold" style={{ color: '#6B1E2E' }}>📋 Ton plan de dissertation</h2>
      <div className={box} style={{ background: '#EDE6D6' }}>
        <p className="titre text-lg font-semibold">Problématique</p>
        <p>{plan.plan_dissertation.problematique}</p>
      </div>
      {plan.plan_dissertation.parties.map((p, i) => (
        <div key={i} className={box} style={{ background: COLORS[i] }}>
          <p className="titre text-lg font-semibold">{LABELS[i]}{p.nature && NATURE[p.nature] ? ` (${NATURE[p.nature]})` : ''}</p>
          <p className="font-medium">{p.titre}</p>
          <p>{p.argument}</p>
          <p className="mt-1 text-sm" style={{ color: '#8B5E3C' }}>Référence : {p.auteur}</p>
        </div>
      ))}
      <div className={box} style={{ background: '#6B1E2E', color: '#F5F0E8' }}>
        <p className="titre text-lg font-semibold">🎯 Ce qu&apos;attend le correcteur</p>
        <p>{plan.exigence_bac}</p>
      </div>
      <div className={box} style={{ background: '#EDE6D6' }}>
        <p><b>Je pensais :</b> {plan.pensee_avant}</p>
        <p><b>Maintenant je pense :</b> {plan.pensee_apres}</p>
        <p className="mt-2"><b>Point fort :</b> {plan.point_fort}</p>
        <p><b>À travailler :</b> {plan.point_a_travailler}</p>
      </div>
      <h3 className="titre text-xl font-semibold" style={{ color: '#6B1E2E' }}>Tes fiches philosophes</h3>
      {plan.fiches_philosophes.map((f, i) => (
        <div key={i} className={box} style={{ background: '#EDE6D6' }}>
          <p className="titre text-lg font-semibold">{f.nom}</p>
          <p><b>Sa thèse :</b> {f.these_dans_discussion}</p>
          <p><b>Contexte :</b> {f.contextualisation}</p>
          <p><b>Dans ta copie :</b> {f.comment_utiliser}</p>
        </div>
      ))}
    </div>
  )
}
