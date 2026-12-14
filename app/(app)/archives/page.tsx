import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { BoutonSupprimerPlan } from '@/components/ActionsCompte'

// v2 : { titre, argument, auteur } ; v3 : phrase de l'élève + exemple de formulation (lib/socrate/plan.ts)
type Partie = { titre: string; argument: string; auteur: string; phrase_eleve?: string | null; exemple?: string | null; proposee?: boolean }

export const dynamic = 'force-dynamic'

// Clé de tri : nom de famille (dernier mot), « Roland Barthes » se range sous B.
const surname = (nom: string) => nom.trim().split(/\s+/).pop() ?? nom

export default async function ArchivesPage({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const { vue } = await searchParams
  const supabase = await createClient()
  const philosophes = vue === 'philosophes'

  const tab = (href: string, label: string, active: boolean) => (
    <Link href={href} className="titre text-lg" style={{ color: active ? '#6B1E2E' : '#8B5E3C', fontWeight: active ? 700 : 500, textDecoration: active ? 'underline' : 'none' }}>{label}</Link>
  )
  const header = (
    <div className="mb-6 flex items-baseline gap-5">
      <h1 className="titre text-3xl font-semibold" style={{ color: '#6B1E2E' }}>Archives</h1>
      {tab('/archives', 'Mes dilemmes', !philosophes)}
      {tab('/archives?vue=philosophes', 'Mes philosophes', philosophes)}
    </div>
  )

  if (philosophes) {
    const { data: fiches } = await supabase.from('fiches_philosophes').select('*').order('nom', { ascending: true })
    const byNom = new Map<string, NonNullable<typeof fiches>>()
    for (const f of fiches ?? []) byNom.set(f.nom, [...(byNom.get(f.nom) ?? []), f])
    return (
      <div>{header}
        {byNom.size === 0 ? <p className="italic">Aucune fiche pour l&apos;instant. Termine un dilemme pour en recevoir.</p> : (
          <div className="flex flex-col gap-4">
            {[...byNom.entries()].sort((a, b) => surname(a[0]).localeCompare(surname(b[0]), 'fr') || a[0].localeCompare(b[0], 'fr')).map(([nom, list]) => (
              <div key={nom} className="rounded-xl p-4" style={{ background: '#EDE6D6' }}>
                <p className="titre text-xl font-semibold" style={{ color: '#6B1E2E' }}>{nom}</p>
                {list.map(f => (
                  <div key={f.id} className="mt-3 border-t pt-3 text-sm" style={{ borderColor: 'rgba(107,30,46,.15)' }}>
                    <p className="titre text-sm uppercase" style={{ color: '#8B5E3C' }}>{f.notion}</p>
                    <p><b>Sa thèse :</b> {f.these_dans_discussion}</p>
                    <p><b>Contexte et raisonnement :</b> {f.contextualisation}</p>
                    <p><b>Dans ta copie :</b> {f.comment_utiliser}</p>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  const { data: sessions } = await supabase.from('sessions').select('*').order('created_at', { ascending: false })
  return (
    <div>{header}
      {!sessions?.length ? <p className="italic">Tu n&apos;as pas encore exploré de dilemme. Lance-toi !</p> : (
        <div className="flex flex-col gap-4">
          {sessions.map(s => {
            const plan = s.plan_dissertation as { problematique?: string; parties?: Partie[] } | null
            return (
              <details key={s.id} className="rounded-xl p-4" style={{ background: '#EDE6D6' }}>
                <summary className="cursor-pointer">
                  <span className="titre text-sm uppercase" style={{ color: '#8B5E3C' }}>{s.notion} · {new Date(s.date).toLocaleDateString('fr-FR')}</span>
                  <span className="titre block text-lg font-semibold" style={{ color: '#6B1E2E' }}>{s.dilemme}</span>
                </summary>
                <div className="mt-3 flex flex-col gap-2 text-sm">
                  {plan?.problematique && <p><b>Problématique :</b> {plan.problematique}</p>}
                  {plan?.parties?.map((p, i) => 'phrase_eleve' in p
                    ? <p key={i}><b>{['Partie 1', 'Partie 2', 'Partie 3'][i]} :</b> {p.phrase_eleve ? <>« {p.phrase_eleve} »{p.proposee ? ' (proposée)' : ''}{p.exemple && <><br /><i>Exemple : {p.exemple}</i></>}</> : <i>à toi de la formuler</i>}{p.auteur && p.auteur !== '—' && <> <i>({p.auteur})</i></>}</p>
                    : <p key={i}><b>{['Partie 1', 'Partie 2', 'Partie 3'][i]} — {p.titre} :</b> {p.argument} <i>({p.auteur})</i></p>)}
                  {s.exigence_bac && <p><b>🎯 Attente du correcteur :</b> {s.exigence_bac}</p>}
                  {s.point_fort && <p><b>Point fort :</b> {s.point_fort}</p>}
                  {s.point_a_travailler && <p><b>À travailler :</b> {s.point_a_travailler}</p>}
                  {s.pensee_avant && <p><b>Je pensais :</b> « {s.pensee_avant} »</p>}
                  {s.pensee_apres && <p><b>Maintenant je pense :</b> « {s.pensee_apres} »</p>}
                  {s.declic && <p><b>Ce qui m&apos;a fait bouger :</b> « {s.declic} »</p>}
                  <BoutonSupprimerPlan id={s.id} />
                </div>
              </details>
            )
          })}
        </div>
      )}
    </div>
  )
}
