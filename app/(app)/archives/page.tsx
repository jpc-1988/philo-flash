import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { traduction } from '@/lib/langue-serveur'
import { BoutonSupprimerPlan } from '@/components/ActionsCompte'
import { BoutonImprimer } from '@/components/BoutonImprimer'
import { insecables } from '@/lib/typographie'
import { nomDeFamille as surname, nomsCanoniques } from '@/lib/auteurs-archives'

// v2 : { titre, argument, auteur } ; v3 : phrase de l'élève + exemple de formulation (lib/socrate/plan.ts)
type Partie = { titre?: string; argument: string; auteur: string; phrase_eleve?: string | null; exemple?: string | null; proposee?: boolean; citation_inexacte?: boolean }

export const dynamic = 'force-dynamic'

// Clé de tri d'une notion : sans l'article, « L'art » se range sous A et « Le travail » sous T.
const sansArticle = (notion: string) => notion.trim().replace(/^(le|la|les)\s+|^l['’]\s*/i, '')
const parNotion = (a: string, b: string) => sansArticle(a).localeCompare(sansArticle(b), 'fr', { sensitivity: 'base' })

export default async function ArchivesPage({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const { vue } = await searchParams
  const supabase = await createClient()
  const philosophes = vue === 'philosophes'
  const { l, t } = await traduction()
  const deuxPoints = l === 'en' ? ':' : '\u00a0:'
  const P = (i: number) => `${t('Partie', 'Part')} ${i + 1}`

  const tab = (href: string, label: string, active: boolean) => (
    <Link href={href} style={{ color: active ? 'var(--vert)' : 'var(--gris)', textDecoration: active ? 'underline' : 'none', textDecorationThickness: '1.5px', textUnderlineOffset: '.22em' }}>{label}</Link>
  )
  const header = (
    <div className="mb-6 flex flex-wrap items-baseline gap-x-5 gap-y-2">
      <h1 className="titre text-3xl">{t('Archives', 'Archive')}</h1>
      {/* Ensemble : sur un téléphone, les deux onglets passent sous le titre au lieu de toucher le bord. */}
      <div className="flex gap-5 whitespace-nowrap">
        {tab('/archives', t('Mes dilemmes', 'My dilemmas'), !philosophes)}
        {tab('/archives?vue=philosophes', t('Mes philosophes', 'My philosophers'), philosophes)}
      </div>
    </div>
  )

  if (philosophes) {
    const { data, error } = await supabase.from('fiches_philosophes').select('*').order('nom', { ascending: true })
    if (error) throw error // une panne ne doit pas s'afficher comme des archives vides
    const fiches = insecables(data)
    const byNom = new Map<string, NonNullable<typeof fiches>>()
    const canon = nomsCanoniques((fiches ?? []).map(f => f.nom)) // « Kant » et « Emmanuel Kant » : une seule entrée
    for (const f of fiches ?? []) { const nom = canon.get(f.nom) ?? f.nom; byNom.set(nom, [...(byNom.get(nom) ?? []), f]) }
    return (
      <div>{header}
        {byNom.size === 0 ? <p className="italic">{t('Aucune fiche pour l’instant. Termine un dilemme pour en recevoir.', 'No author notes yet. Finish a dilemma to receive some.')}</p> : (
          <div id="toutes-les-fiches" className="flex flex-col gap-4">
            <p className="imprime-seulement titre text-2xl">{t('Mes philosophes', 'My philosophers')}</p>
            <BoutonImprimer cible="toutes-les-fiches">{t('Imprimer ou enregistrer en PDF toutes mes fiches', 'Print or save as PDF all my author notes')}</BoutonImprimer>
            {[...byNom.entries()].sort((a, b) => surname(a[0]).localeCompare(surname(b[0]), 'fr') || a[0].localeCompare(b[0], 'fr')).map(([nom, list]) => (
              <div key={nom} className="bloc" data-imprimable>
                <p className="titre text-xl" style={{ color: 'var(--vert)' }}>{nom}</p>
                <BoutonImprimer>{t('Imprimer ou enregistrer en PDF les fiches de cet auteur', 'Print or save as PDF the notes on this author')}</BoutonImprimer>
                {[...list].sort((a, b) => parNotion(a.notion ?? '', b.notion ?? '')).map(f => (
                  <div key={f.id} className="mt-3 border-t pt-3 text-sm" style={{ borderColor: 'var(--filet)' }}>
                    <p className="note">{f.notion}</p>
                    <p><b>{t('Sa thèse :', 'Thesis:')}</b> {f.these_dans_discussion}</p>
                    <p><b>{t('Contexte et raisonnement :', 'Context and reasoning:')}</b> {f.contextualisation}</p>
                    <p><b>{t('Dans ta copie :', 'In your essay:')}</b> {f.comment_utiliser}</p>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  const { data, error } = await supabase.from('sessions').select('*').order('created_at', { ascending: false })
  if (error) throw error
  const sessions = insecables(data)
  // Sans plan mais avec une séance commencée : ne pas lui dire qu'il n'a rien fait.
  const { data: gardee } = sessions?.length ? { data: null } : await supabase.from('seances_en_cours').select('dilemme_id').maybeSingle()
  // Plans rangés par notion (ordre alphabétique, sans l'article), puis du plus récent au plus ancien dans chaque notion.
  const parNotionMap = new Map<string, NonNullable<typeof sessions>>()
  for (const s of sessions ?? []) parNotionMap.set(s.notion, [...(parNotionMap.get(s.notion) ?? []), s])
  const notions = [...parNotionMap.entries()].sort((a, b) => parNotion(a[0], b[0]))
  return (
    <div>{header}
      {gardee ? <p>{t('Ton premier plan apparaîtra ici quand tu auras terminé ton dilemme en cours.', 'Your first outline will appear here once you finish the dilemma you have started.')} <Link href={`/chat?id=${gardee.dilemme_id}`} className="underline">{t('Reprendre mon dilemme', 'Resume my dilemma')}</Link></p> : !sessions?.length ? <p className="italic">{t('Tu n’as pas encore exploré de dilemme. Lance-toi !', 'You have not explored a dilemma yet. Go ahead!')}</p> : (
        <div id="tous-les-plans" className="flex flex-col gap-8">
          <p className="imprime-seulement titre text-2xl">{t('Mes plans', 'My outlines')}</p>
          <BoutonImprimer cible="tous-les-plans">{t('Imprimer ou enregistrer en PDF tous mes plans', 'Print or save as PDF all my outlines')}</BoutonImprimer>
          {notions.map(([notion, liste]) => (
            <section key={notion}>
              <h2 className="titre text-xl">{notion} <span className="note">{liste.length} {t('plan', 'outline')}{liste.length > 1 ? 's' : ''}</span></h2>
              <div className="mt-2 flex flex-col gap-3">
                {liste.map(s => {
                  const plan = s.plan_dissertation as { problematique?: string; parties?: Partie[] } | null
                  return (
                    <details key={s.id} className="bloc" data-imprimable>
                      <summary className="cursor-pointer">
                        <span className="note"><span className="imprime-seulement">{s.notion}</span>{new Date(s.date).toLocaleDateString(l === 'en' ? 'en-GB' : 'fr-FR', l === 'en' ? { day: 'numeric', month: 'long', year: 'numeric' } : undefined)}</span>
                        <span className="block text-lg" style={{ color: 'var(--vert)' }}>{s.dilemme}</span>
                      </summary>
                      <div className="mt-3 flex flex-col gap-2 text-sm">
                        {plan?.problematique && <p><b>{t('Problématique :', 'Central question:')}</b> {plan.problematique}</p>}
                        {plan?.parties?.map((p, i) => 'phrase_eleve' in p
                          // La phrase brute de l'élève n'est montrée qu'en partie 3 (sa réponse finale), ou quand il n'existe pas de version rédigée.
          ? <p key={i}><b>{P(i)}{p.titre ? ` — ${p.titre}` : ''}{deuxPoints}</b> {p.phrase_eleve
              ? <>{p.exemple ?? <>«&nbsp;{p.phrase_eleve}&nbsp;»</>}{p.proposee ? t(' (proposée)', ' (suggested)') : ''}{p.exemple && i === 2 && !p.citation_inexacte && <><br /><i>{t('Ce que tu as dit :', 'What you said:')}</i> «&nbsp;{p.phrase_eleve}&nbsp;»</>}</>
              : <i>{t('à toi de la formuler', 'yours to write')}</i>}{p.auteur && p.auteur !== '—' && <> <i>({p.auteur})</i></>}</p>
                          : <p key={i}><b>{P(i)} — {p.titre}{deuxPoints}</b> {p.argument} <i>({p.auteur})</i></p>)}
                        {s.exigence_bac && <p><b>{t('Attente du correcteur :', 'What the examiner expects:')}</b> {s.exigence_bac}</p>}
                        {s.point_fort && <p><b>{t('Point fort :', 'Strength:')}</b> {s.point_fort}</p>}
                        {s.point_a_travailler && <p><b>{t('À travailler :', 'To work on:')}</b> {s.point_a_travailler}</p>}
                        {s.pensee_avant && <p><b>{t('Je pensais :', 'I used to think:')}</b> {s.pensee_avant}</p>}
                        {s.pensee_apres && <p><b>{t('Maintenant je pense :', 'Now I think:')}</b> {s.pensee_apres}</p>}
                        {s.declic && <p><b>{t('Ce qui m’a aidé :', 'What helped me:')}</b> {s.declic}</p>}
                        <BoutonImprimer>{t('Imprimer ou enregistrer ce plan en PDF', 'Print or save this outline as PDF')}</BoutonImprimer>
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
