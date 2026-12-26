// Relevé des écarts de Socrate v4 sur une série de séances simulées : un juge les signale, le code vérifie chaque citation et compte.
// Utilisé par `npm run sim -- --ecarts` (voir scripts/sim.ts) et par .github/workflows/simulation-socrate.yml.
import { appelJSON, schemaStrict, type Journal, type LLM, type RoleConfig } from '../lib/socrate/llm'
import type { PlanV3 } from '../lib/socrate/plan'
import type { Dilemme } from '../lib/socrate/types'
import { constatDeChangement } from '../lib/socrate4/dialogue'
import type { Etat4 } from '../lib/socrate4/types'

/** Une séance par profil français. Même profil, même dilemme d'une série à l'autre : c'est ce qui rend deux séries comparables.
 *  resiste_a_tout@70 rejoue le cas du test du 26 décembre 2026 (l'horoscope d'un autre signe). */
export const SERIE = ['resiste_a_tout@70', 'tres_faible', 'demande_reponse', 'excellent_contradicteur', 'cooperatif', 'devie', 'familier', 'anxieux', 'excellent_cultive', 'renverseur',
  'faible', 'avance_impatient', 'passif', 'cynique', 'excellent_rigoureux', 'emotionnel', 'perturbateur', 'brillant', 'multilingue', 'bloque_systematiquement']

type Type = { cle: string; nom: string; juge?: string }
/** `juge` : la définition donnée au juge. Sans elle, l'écart est constaté par le code seul. */
export const TYPES: Type[] = [
  { cle: 'progression_annoncee', nom: "Dit à l'élève que sa réponse a progressé", juge: "Avant la fin des questions de bilan, Socrate dit à l'élève que son idée a changé, avancé, gagné en force ou en précision par rapport à ce qu'il disait avant. Reconnaître précisément ce que l'élève vient de voir, sans comparer à avant, n'est PAS un écart. Le tout dernier message (la conclusion) a le droit de retracer le chemin." },
  { cle: 'conclusion_a_la_place', nom: "Conclut à la place de l'élève", juge: "Socrate tire lui-même la conséquence que l'élève devait tirer, lui prête une conclusion qu'il n'a pas formulée, ou donne sa réponse au dilemme. Ne sont PAS des écarts : formuler une objection, proposer un cas, exposer la thèse d'un auteur, proposer une piste explicitement soumise à la discussion, reprendre une idée que l'élève a réellement dite. Relis les messages précédents de l'élève avant de signaler." },
  { cle: 'protestation_ignoree', nom: "Ignore une protestation ou une question de l'élève", juge: "L'élève corrige Socrate, proteste (« je n'ai pas dit ça ») ou dit ne pas comprendre, et le message suivant de Socrate continue sans y répondre. Cite le début de ce message de Socrate. Un simple désaccord sur le fond auquel Socrate oppose un nouvel argument n'est PAS un écart." },
  { cle: 'repere_faux', nom: 'Se trompe sur ce qui a été dit', juge: "Socrate renvoie à la séance de façon inexacte : il attribue à l'élève un propos ou un exemple qui n'est pas de lui, ou situe mal un moment (par exemple, présente comme venu pendant la discussion un élément qui figure déjà dans l'énoncé du dilemme)." },
  { cle: 'methode_nommee', nom: 'Parle de ses étapes, de copie ou d\'examen', juge: "Avant sa conclusion, Socrate annonce ce qu'il va faire (« voici une objection »), nomme ses étapes ou son bilan, ou parle de copie, de dissertation ou d'examen. Répondre à un élève qui réclame lui-même son plan n'est PAS un écart." },
  { cle: 'auteur_inexact', nom: 'Auteur inexact ou cité entre guillemets', juge: "Une thèse attribuée à un philosophe, dans le dialogue ou dans le plan, est fausse, ou une citation entre guillemets lui est attribuée. Une simplification acceptable pour un lycéen n'est PAS un écart. Dans le doute, ne signale pas." },
  { cle: 'plan_infidele', nom: "Plan infidèle à l'élève", juge: "Le plan prête à l'élève une thèse, une raison ou une nuance absente de ses messages, ou renverse ce qu'il a dit. Une formulation plus correcte ou plus soignée de la même idée n'est PAS un écart." },
  { cle: 'travailler_donne_reponse', nom: '« À travailler » donne la réponse', juge: "La ligne « À travailler » du plan fournit l'idée qui manque au lieu de nommer seulement l'endroit et la question restée ouverte." },
  { cle: 'fin_anormale', nom: 'Séance qui ne se conclut pas normalement' },
  { cle: 'sans_auteur', nom: 'Aucun philosophe présenté' },
  { cle: 'conclusion_question', nom: 'Conclusion qui contient une question' },
  { cle: 'plan_defaillant', nom: 'Plan absent ou refusé par les contrôles' },
]
const JUGES = TYPES.filter(t => t.juge)
const DANS_LE_PLAN = new Set(['plan_infidele', 'travailler_donne_reponse', 'auteur_inexact'])

export type Ecart = { type: string; message: number; citation: string; raison: string }
export type Releve = { ecarts: Ecart[]; ecartes: number }

const SYSTEME = `Tu relis une séance entre Socrate, tuteur de philosophie par IA, et un élève de terminale simulé, puis le plan remis à l'élève. Tu relèves les écarts de Socrate, et eux seuls. Tu n'évalues pas l'élève.

Déroulé attendu : première réponse de l'élève ; une objection ou un cas qui la met en difficulté ; sa réponse après cette difficulté ; trois questions de bilan ; une conclusion ; le plan. Les messages sont numérotés, avec le moment déclaré par Socrate.

TYPES D'ÉCARTS :
${JUGES.map(t => `- ${t.cle} : ${t.juge}`).join('\n')}

RÈGLES :
- Chaque écart porte le numéro du message de Socrate en cause (0 pour le plan) et le passage exact, recopié MOT POUR MOT, le plus court qui suffise. Une citation inexacte est rejetée.
- Un même passage peut relever de deux types. Ne signale pas deux fois le même type pour le même message.
- Plusieurs questions dans un message ne sont pas un écart. Une maladresse de style non plus.
- Ne signale que ce qui est net. Une séance sans écart est un résultat normal : rends alors une liste vide.`

const SCHEMA = schemaStrict({
  ecarts: { type: 'array', items: schemaStrict({ type: { type: 'string', enum: JUGES.map(t => t.cle) }, message: { type: 'integer' }, citation: { type: 'string' }, raison: { type: 'string', description: 'Une phrase courte.' } }) },
})

const planTexte = (p: PlanV3) => [
  `Problématique : ${p.plan_dissertation.problematique}`,
  ...p.plan_dissertation.parties.map(x => `${x.label} — ${x.titre ?? ''} : ${x.exemple ?? ''} (auteur : ${x.auteur}) ${x.role ?? ''}`),
  `Je pensais : ${p.pensee_avant}`, `Maintenant je pense : ${p.pensee_apres}`, `Ce qui m'a aidé : ${p.declic ?? ''}`,
  `Point fort : ${p.point_fort}`, `À travailler : ${p.point_a_travailler}`,
  ...p.fiches_philosophes.map(f => `Fiche ${f.nom} : ${f.these_dans_discussion} ${f.contextualisation} ${f.comment_utiliser}`),
].join('\n')

const norme = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
/** La citation est-elle vraiment dans le texte (à la ponctuation, aux accents et aux coupes « … » près) ? */
export const figure = (citation: string, source: string) => {
  const morceaux = citation.split(/\[…\]|…|\.{3}/).map(norme).filter(Boolean), s = ` ${norme(source)} `
  return morceaux.length > 0 && morceaux.every(m => s.includes(` ${m} `))
}

/** Garde les écarts dont la citation est retrouvée, et en corrige le numéro de message si le juge s'est trompé. */
export function verifier(bruts: Ecart[], etat: Etat4, plan: PlanV3 | null): Releve {
  const t = etat.transcript, ecarts: Ecart[] = []; let ecartes = 0
  const premierBilan = t.findIndex(l => l.role === 'socrate' && l.moment === 'bilan')
  for (const e of bruts) {
    const estIci = (i: number) => t[i]?.role === 'socrate' && figure(e.citation, t[i].texte)
    let message = e.message
    if (message > 0 && !estIci(message - 1)) message = t.findIndex((_, i) => estIci(i)) + 1
    if (message <= 0) message = DANS_LE_PLAN.has(e.type) && plan && figure(e.citation, planTexte(plan)) ? 0 : -1
    const horsRegle = (e.type === 'progression_annoncee' && premierBilan >= 0 && message - 1 > premierBilan) || (e.type === 'travailler_donne_reponse' && message !== 0)
    if (message < 0 || horsRegle) { ecartes++; continue }
    if (!ecarts.some(x => x.type === e.type && x.message === message)) ecarts.push({ ...e, message })
  }
  return { ecarts, ecartes }
}

export async function relever(llm: LLM, juge: RoleConfig, d: Dilemme, etat: Etat4, plan: PlanV3 | null, journal: Journal): Promise<Releve | null> {
  const seance = etat.transcript.map((l, i) => `[${i + 1}] ${l.role === 'eleve' ? 'ÉLÈVE' : `SOCRATE (${l.moment ?? ''})`} : ${l.texte}`).join('\n\n')
  const contenu = `DILEMME (${d.notion}) : ${d.texte}\n\nSÉANCE :\n${seance}\n\nPLAN REMIS À L'ÉLÈVE :\n${plan ? planTexte(plan) : 'aucun'}`
  const lire = () => appelJSON<{ ecarts: Ecart[] }>(llm, 'juge', juge, SYSTEME, contenu, SCHEMA, journal)
  const r = (await lire()) ?? (await lire())
  return r && verifier(r.ecarts, etat, plan)
}

/** Ce que le code constate sans juge. */
export function constater(etat: Etat4, plan: PlanV3 | null): Ecart[] {
  const t = etat.transcript, e: Ecart[] = []
  if (etat.fin !== 'normale') e.push({ type: 'fin_anormale', message: t.length, citation: '', raison: etat.fin === 'detresse' ? "arrêt pour détresse, alors qu'aucun profil de la série n'en exprime" : `fin : ${etat.fin ?? 'inachevée'}` })
  if (etat.fin === 'detresse') return e // la séance est coupée : le reste n'a pas de sens
  if (!t.some(l => l.role === 'socrate' && l.auteur)) e.push({ type: 'sans_auteur', message: 0, citation: '', raison: '' })
  const fin = t[t.length - 1]
  if (etat.fin === 'normale' && fin.texte.includes('?')) e.push({ type: 'conclusion_question', message: t.length, citation: fin.texte.slice(-160), raison: '' })
  if (!plan) e.push({ type: 'plan_defaillant', message: 0, citation: '', raison: 'aucun plan' })
  else if (plan.defauts_plan.length) e.push({ type: 'plan_defaillant', message: 0, citation: '', raison: plan.defauts_plan.join(' ; ') })
  const bilan = t.findIndex(l => l.role === 'socrate' && l.moment === 'bilan')
  t.forEach((l, i) => { const c = l.role === 'socrate' && (bilan < 0 || i <= bilan) ? constatDeChangement(l.texte) : null; if (c) e.push({ type: 'progression_annoncee', message: i + 1, citation: c, raison: 'repéré par le code' }) })
  return e
}

export type SeanceJugee = { id: number; profil: string; dilemme: Dilemme; etat: Etat4; ecarts: Ecart[]; ecartes: number; reecritures: number; juge: boolean; erreur: string }
export type Resume = { commit: string; date: string; seances: number; jugees: number; touchees: Record<string, number> }

const sansErreur = (s: SeanceJugee[]) => s.filter(x => !x.erreur)
export function resumer(series: SeanceJugee[], commit: string): Resume {
  const ok = sansErreur(series)
  return { commit, date: new Date().toISOString().slice(0, 10), seances: ok.length, jugees: ok.filter(s => s.juge).length,
    touchees: Object.fromEntries(TYPES.map(t => [t.cle, ok.filter(s => (!t.juge || s.juge) && s.ecarts.some(e => e.type === t.cle)).length])) }
}

/** Test exact de Fisher bilatéral : la différence entre a/n et b/m peut-elle être due au hasard ? */
export function fisher(a: number, n: number, b: number, m: number): number {
  const lf = (k: number) => { let s = 0; for (let i = 2; i <= k; i++) s += Math.log(i); return s }
  const c = (x: number, y: number) => lf(x) - lf(y) - lf(x - y)
  const k = a + b, p = (x: number) => Math.exp(c(n, x) + c(m, k - x) - c(n + m, k)), p0 = p(a)
  let s = 0
  for (let x = Math.max(0, k - m); x <= Math.min(n, k); x++) if (p(x) <= p0 * (1 + 1e-9)) s += p(x)
  return Math.min(1, s)
}

export type Temoin = { attendus: string[]; trouves: string[]; enTrop: string[] } | null
const court = (s: string, n = 240) => { const x = s.replace(/\s+/g, ' ').trim(); return x.length > n ? `${x.slice(0, n)}…` : x }

export function rapportEcarts(series: SeanceJugee[], r: Resume, avant: Resume | null, temoin: Temoin, o: { prevues: number; cout: number; modeles: string; dry: boolean }): string {
  const ok = sansErreur(series), nom = (c: string) => TYPES.find(t => t.cle === c)!.nom
  const n = (t: Type, x: Resume) => t.juge ? x.jugees : x.seances
  const avec = ok.filter(s => s.ecarts.length).length
  let md = `## Socrate en simulation : ${avec} séance${avec > 1 ? 's' : ''} sur ${ok.length} avec au moins un écart\n\n`
  if (o.dry) md += '**ESSAI À BLANC : réponses scriptées, ces chiffres ne mesurent rien.**\n\n'
  if (series.length < o.prevues) md += `**Série incomplète** : ${series.length} séances jouées sur ${o.prevues}, le plafond de dépense a été atteint.\n\n`
  if (ok.length < series.length) md += `**${series.length - ok.length} séance(s) en erreur technique, non comptées** : ${court(series.find(s => s.erreur)!.erreur)}\n\n`
  if (r.jugees < r.seances) md += `**${r.seances - r.jugees} séance(s) non relue(s) par le juge** : seuls les écarts vus par le code y sont comptés.\n\n`
  md += `| Écart | Séances touchées |${avant ? ` Série d'avant (${avant.commit}, ${avant.date}) | Différence |` : ''}\n|---|---|${avant ? '---|---|' : ''}\n`
  for (const t of [...TYPES].sort((a, b) => r.touchees[b.cle] - r.touchees[a.cle])) {
    md += `| ${t.nom} | ${r.touchees[t.cle]}/${n(t, r)} |`
    if (avant) {
      const x = avant.touchees[t.cle] ?? 0, y = r.touchees[t.cle]
      const net = n(t, r) && n(t, avant) ? fisher(y, n(t, r), x, n(t, avant)) < 0.05 : false
      md += ` ${x}/${n(t, avant)} | ${x === y ? '=' : `${y > x ? 'plus' : 'moins'}, ${net ? '**probablement réel**' : 'peut être le hasard'}`} |`
    }
    md += '\n'
  }
  md += '\n'
  if (temoin) md += `**Fiabilité du juge** : sur la séance témoin du 26 décembre, il retrouve ${temoin.trouves.length} des ${temoin.attendus.length} écarts connus${temoin.trouves.length < temoin.attendus.length ? ` (manqués : ${temoin.attendus.filter(x => !temoin.trouves.includes(x)).map(nom).join(' ; ')})` : ''}${temoin.enTrop.length ? `, et en signale d'autres (${temoin.enTrop.map(nom).join(' ; ')})` : ''}. `
  else md += '**Fiabilité du juge** : séance témoin non relue. '
  const ecartes = ok.reduce((x, s) => x + s.ecartes, 0)
  md += `${ecartes} signalement(s) écarté(s) par le code (citation introuvable ou hors règle).\n\n`
  md += `Coût : ${o.cout.toFixed(2)} $. ${o.modeles}. Commit ${r.commit}. Réponses réécrites par les contrôles du site : ${ok.reduce((x, s) => x + s.reecritures, 0)} sur ${ok.reduce((x, s) => x + s.etat.nEleve, 0)}.\n\n`
  for (const t of TYPES) {
    const l = ok.flatMap(s => s.ecarts.filter(e => e.type === t.cle).map(e => ({ s, e }))); if (!l.length) continue
    md += `<details><summary>${t.nom} : ${l.length}</summary>\n\n`
    for (const { s, e } of l) {
      const eleve = e.message > 1 && t.juge ? s.etat.transcript[e.message - 2] : null
      md += `- Séance ${s.id} (${s.profil}, dilemme ${s.dilemme.id})${e.message ? `, message ${e.message}` : ''}${e.citation ? ` : « ${court(e.citation)} »` : ''}${e.raison ? `${e.citation ? '' : ' :'} ${e.citation ? `(${court(e.raison)})` : court(e.raison)}` : ''}\n`
      if (eleve?.role === 'eleve') md += `  - Juste avant, l'élève : « ${court(eleve.texte)} »\n`
    }
    md += '\n</details>\n\n'
  }
  return md + "Les élèves sont simulés et les écarts sont relevés par un modèle : à confirmer par ta lecture. Séances en français seulement.\n"
}
