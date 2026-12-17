import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { BoutonSupprimerPlan } from '@/components/ActionsCompte'
import { BoutonImprimer } from '@/components/BoutonImprimer'
import { nomDeFamille as surname, nomsCanoniques } from '@/lib/auteurs-archives'

// v2 : { titre, argument, auteur } ; v3 : phrase de l'élève + exemple de formulation (lib/socrate/plan.ts)
type Partie = { titre: string; argument: string; auteur: string; phrase_eleve?: string | null; exemple?: string | null; proposee?: boolean }

export const dynamic = 'force-dynamic'

// Clé de tri d'une notion : sans l'article, « L'art » se range sous A et « Le travail » sous T.
const sansArticle = (notion: string) => notion.trim().replace(/^(le|la|les)\s+|^l['’]\s*/i, '')
const parNotion = (a: string, b: string) => sansArticle(a).localeCompare(sansArticle(b), 'fr', { sensitivity: 'base' })

export default async function ArchivesPage({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const { vue } = await searchParams
  const supabase = await createClient()
  const philosophes = vue === 'philosophes'

  const tab = (href: string, label: string, active: boolean) => (
    <Link href={href} style={{ color: active ? 'var(--vert)' : 'var(--gris)', textDecoration: active ? 'underline' : 'none', textDecorationThickness: '1.5px', textUnderlineOffset: '.22em' }}>{label}</Link>
  )
  const header = (
    <div className="mb-6 flex items-baseline gap-5">
      <h1 className="titre text-3xl">Archives</h1>
      {tab('/archives', 'Mes dilemmes', !philosophes)}
      {tab('/archives?vue=philosophes', 'Mes philosophes', philosophes)}
    </div>
  )

  if (philosophes) {
    const { data: fiches } = await supabase.from('fiches_philosophes').select('*').order('nom', { ascending: true })
    const byNom = new Map<string, NonNullable<typeof fiches>>()
    const canon = nomsCanoniques((fiches ?? []).map(f => f.nom)) // « Kant » et « Emmanuel Kant » : une seule entrée
    for (const f of fiches ?? []) { const nom = canon.get(f.nom) ?? f.nom; byNom.set(nom, [...(byNom.get(nom) ?? []), f]) }
    return (
      <div>{header}
        {byNom.size === 0 ? <p className="italic">Aucune fiche pour l&apos;instant. Termine un dilemme pour en recevoir.</p> : (
          <div id="toutes-les-fiches" className="flex flex-col gap-4">
            <p className="imprime-seulement titre text-2xl">Mes philosophes</p>
            <BoutonImprimer cible="toutes-les-fiches">Imprimer ou enregistrer en PDF toutes mes fiches</BoutonImprimer>
            {[...byNom.entries()].sort((a, b) => surname(a[0]).localeCompare(surname(b[0]), 'fr') || a[0].localeCompare(b[0], 'fr')).map(([nom, list]) => (
              <div key={nom} className="bloc" data-imprimable>
                <p className="titre text-xl" style={{ color: 'var(--vert)' }}>{nom}</p>
                <BoutonImprimer>Imprimer ou enregistrer en PDF les fiches de cet auteur</BoutonImprimer>
                {[...list].sort((a, b) => parNotion(a.notion ?? '', b.notion ?? '')).map(f => (
                  <div key={f.id} className="mt-3 border-t pt-3 text-sm" style={{ borderColor: 'var(--filet)' }}>
                    <p className="note">{f.notion}</p>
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
  // Plans rangés par notion (ordre alphabétique, sans l'article), puis du plus récent au plus ancien dans chaque notion.
  const parNotionMap = new Map<string, NonNullable<typeof sessions>>()
  for (const s of sessions ?? []) parNotionMap.set(s.notion, [...(parNotionMap.get(s.notion) ?? []), s])
  const notions = [...parNotionMap.entries()].sort((a, b) => parNotion(a[0], b[0]))
  return (
    <div>{header}
      {!sessions?.length ? <p className="italic">Tu n&apos;as pas encore exploré de dilemme. Lance-toi !</p> : (
        <div id="tous-les-plans" className="flex flex-col gap-8">
          <p className="imprime-seulement titre text-2xl">Mes plans</p>
          <BoutonImprimer cible="tous-les-plans">Imprimer ou enregistrer en PDF tous mes plans</BoutonImprimer>
          {notions.map(([notion, liste]) => (
            <section key={notion}>
              <h2 className="titre text-xl">{notion} <span className="note">{liste.length} plan{liste.length > 1 ? 's' : ''}</span></h2>
              <div className="mt-2 flex flex-col gap-3">
                {liste.map(s => {
                  const plan = s.plan_dissertation as { problematique?: string; parties?: Partie[] } | null
                  return (
                    <details key={s.id} className="bloc" data-imprimable>
                      <summary className="cursor-pointer">
                        <span className="note"><span className="imprime-seulement">{s.notion}</span>{new Date(s.date).toLocaleDateString('fr-FR')}</span>
                        <span className="block text-lg" style={{ color: 'var(--vert)' }}>{s.dilemme}</span>
                      </summary>
                      <div className="mt-3 flex flex-col gap-2 text-sm">
                        {plan?.problematique && <p><b>Problématique :</b> {plan.problematique}</p>}
                        {plan?.parties?.map((p, i) => 'phrase_eleve' in p
                          ? <p key={i}><b>{['Partie 1', 'Partie 2', 'Partie 3'][i]} :</b> {p.phrase_eleve ? <>« {p.phrase_eleve} »{p.proposee ? ' (proposée)' : ''}{p.exemple && <><br /><i>Exemple : {p.exemple}</i></>}</> : <i>à toi de la formuler</i>}{p.auteur && p.auteur !== '—' && <> <i>({p.auteur})</i></>}</p>
                          : <p key={i}><b>{['Partie 1', 'Partie 2', 'Partie 3'][i]} — {p.titre} :</b> {p.argument} <i>({p.auteur})</i></p>)}
                        {s.exigence_bac && <p><b>Attente du correcteur :</b> {s.exigence_bac}</p>}
                        {s.point_fort && <p><b>Point fort :</b> {s.point_fort}</p>}
                        {s.point_a_travailler && <p><b>À travailler :</b> {s.point_a_travailler}</p>}
                        {s.pensee_avant && <p><b>Je pensais :</b> « {s.pensee_avant} »</p>}
                        {s.pensee_apres && <p><b>Maintenant je pense :</b> « {s.pensee_apres} »</p>}
                        {s.declic && <p><b>Ce qui m&apos;a aidé :</b> « {s.declic} »</p>}
                        <BoutonImprimer>Imprimer ou enregistrer ce plan en PDF</BoutonImprimer>
                        <BoutonSupprimerPlan id={s.id} />
                      </div>
                    </details>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
