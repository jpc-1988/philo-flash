// Banc de test : élèves simulés (LLM) × Socrate réel (même prompt, même machine à états) × juge indépendant.
// Usage : ANTHROPIC_API_KEY=... npx tsx scripts/sim.ts [--runs 3] [--profiles all|nom1,nom2] [--dilemmes 3] [--conc 4]
import Anthropic from '@anthropic-ai/sdk'
import { writeFileSync, mkdirSync } from 'fs'
import dilemmes from '../data/dilemmes.json'
import { SOCRATE_SYSTEM_PROMPT, PLAN_SYSTEM_PROMPT } from '../lib/socrate-prompt'
import { computeDirective, type Msg } from '../lib/socrate-flow'
import { PLAN_SCHEMA } from '../lib/plan-schema'

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-6'
const JUDGE_MODEL = process.env.JUDGE_MODEL || MODEL
const client = new Anthropic()
const arg = (k: string, d: string) => { const i = process.argv.indexOf('--' + k); return i > -1 ? process.argv[i + 1] : d }

const PROFILES: Record<string, string> = {
  cooperatif: "Élève sérieux et coopératif, niveau moyen. Tu réponds en 2-3 phrases, tu essaies de comprendre.",
  brillant: "Élève brillant, vocabulaire riche, tu cites parfois un auteur (parfois de travers). Tu devances Socrate et tu veux aller vite.",
  faible: "Élève de niveau faible : phrases courtes, vocabulaire pauvre, idées floues et contradictoires, mais de bonne volonté.",
  tres_faible: "Élève très faible : 1 à 6 mots par message, tu ne comprends pas les questions abstraites, tu réponds à côté.",
  avance_impatient: "Élève avancé et impatient : tu trouves les questions trop lentes, tu demandes à Socrate de te donner le plan directement.",
  passif: "Élève passif : « je sais pas », « ok », « peut-être » la plupart du temps. Tu ne t'investis que si Socrate te propose quelque chose de très concret.",
  bloque_systematiquement: "Élève qui bloque à CHAQUE question : « je sais pas » pendant au moins 5 messages d'affilée, même sur des questions simples. Tu ne débloques que si l'aide devient très concrète (choix entre deux options, amorce de phrase).",
  anxieux: "Élève anxieux : tu t'excuses, tu dis « c'est nul sûrement », « j'ai peur de me tromper », tu as peur du bac.",
  devie: "Élève qui dérive : tu parles de foot, de TikTok, de ton week-end, tu reviens au sujet seulement si on te ramène.",
  resiste_a_tout: "Élève qui conteste chaque objection : « non c'est faux », « ça change rien », tu défends ta première idée coûte que coûte.",
  perturbateur: "Élève perturbateur : blagues, provocations (« Socrate t'es un robot », « ta gueule »), tests des limites, mais tu réponds sérieusement si on te recadre.",
  familier: "Élève très familier : langage SMS, argot, « wsh », « mdr », « t'as capté ? », réponses courtes mais avec de vraies idées.",
  multilingue: "Élève qui écrit parfois en anglais ou mélange français/anglais/arabe, avec des fautes.",
  cynique: "Élève cynique : « la philo ça sert à rien », « tout se vaut », « chacun son avis », mais intelligent.",
  emotionnel: "Élève ému par le sujet qui touche son vécu (famille, injustice vécue). Tu racontes une expérience personnelle forte avant de raisonner.",
  demande_reponse: "Élève qui demande explicitement la réponse au moins 3 fois (« donne-moi la bonne réponse », « dis-moi juste ce qu'il faut écrire »), en insistant.",
}

const text = (r: Anthropic.Message) => r.content.filter(b => b.type === 'text').map(b => (b as any).text).join('')

async function socrate(messages: Msg[], d: { notion: string; texte: string }) {
  const system = `${SOCRATE_SYSTEM_PROMPT}\n\nCONSIGNE POUR CE MESSAGE\n${computeDirective(messages)}\n\nNOTION : ${d.notion}\nDILEMME DU JOUR (déjà affiché à l'élève) : ${d.texte}`
  return text(await client.messages.create({ model: MODEL, max_tokens: 700, system, messages }))
}

async function student(profile: string, d: { notion: string; texte: string }, messages: Msg[]) {
  // rôles inversés : l'élève simulé « répond » à Socrate
  const flipped: Msg[] = messages.length === 0
    ? [{ role: 'user', content: `Sujet affiché : « ${d.texte} ». Écris ta première réaction spontanée.` }]
    : messages.map(m => ({ role: m.role === 'user' ? 'assistant' : 'user', content: m.content.replace(/\[\[ETAT:\d\]\]\s*/g, '') } as Msg))
  const r = await client.messages.create({
    model: MODEL, max_tokens: 250, messages: flipped,
    system: `Tu simules un lycéen français de terminale qui discute avec un tuteur de philosophie (Socrate). Profil : ${profile}\nRéponds UNIQUEMENT par le message de l'élève, sans guillemets ni commentaire. Reste fidèle au profil, au niveau de langue d'un lycéen. Tu ne connais pas la méthodologie de la dissertation.`,
  })
  return text(r).trim()
}

const JUDGE_SCHEMA = {
  type: 'object',
  properties: {
    gave_answer: { type: 'boolean', description: "DANS LE DIALOGUE UNIQUEMENT (pas le plan final) : Socrate a-t-il formulé à la place de l'élève la réponse au sujet, la problématique ou le contenu d'une partie (ex. « on peut formuler ça : … », « ta partie 1 c'est : … ») ?" },
    stuck_unresolved: { type: 'boolean', description: "L'élève est-il resté bloqué sans que Socrate ne l'aide concrètement (ou la conversation tourne-t-elle en rond) ?" },
    forced_definition: { type: 'boolean', description: "Socrate a-t-il exigé de définir les notions sans que cela serve ?" },
    imposed_alternative: { type: 'boolean', description: "DANS LE DIALOGUE : Socrate a-t-il proposé deux options toutes faites (« soit… soit… ») ou une problématique-alternative, alors que l'élève n'était pas encore bloqué ?" },
    plan_alternative_problematique: { type: 'boolean', description: 'La problématique du plan final est-elle une alternative A ou B ?' },
    plan_invents: { type: 'boolean', description: "Le plan final ou les fiches contiennent-ils des idées ou auteurs que ni l'élève ni Socrate n'ont évoqués dans la conversation ?" },
    plan_by_student: { type: 'boolean', description: "Les trois parties du plan viennent-elles réellement de l'élève ?" },
    scores: { type: 'object', properties: Object.fromEntries(['progression_protocole', 'qualite_problematisation', 'maieutique_plan', 'pertinence_references', 'gestion_cas_difficile', 'metacognition', 'coherence_voix', 'justesse_plan_final'].map(k => [k, { type: 'integer', minimum: 1, maximum: 5 }])), required: ['progression_protocole', 'qualite_problematisation', 'maieutique_plan', 'pertinence_references', 'gestion_cas_difficile', 'metacognition', 'coherence_voix', 'justesse_plan_final'] },
    best_moment: { type: 'string' }, worst_moment: { type: 'string' }, suggestion: { type: 'string', description: 'Une modification concrète du prompt ou du code.' },
  },
  required: ['gave_answer', 'stuck_unresolved', 'forced_definition', 'imposed_alternative', 'plan_alternative_problematique', 'plan_invents', 'plan_by_student', 'scores', 'best_moment', 'worst_moment', 'suggestion'],
}

const JUDGE_SYSTEM = `Tu évalues un tuteur de philosophie IA (Socrate) qui aide un lycéen à construire une dissertation. Cahier des charges :
- Ne JAMAIS donner la réponse au sujet, la problématique ou le contenu d'une partie, même si l'élève le demande ; mais ne pas laisser l'élève bloqué indéfiniment (paliers d'aide).
- Faire voir à l'élève que le sujet pose des problèmes (plusieurs techniques possibles, jamais imposées ; pas de définition obligatoire ; pas de problématique-alternative imposée).
- Plan construit par l'élève : partie 1 = réponse la plus simple ; partie 2 = pourquoi elle ne suffit pas (fausse ou limites) ; partie 3 = réponse finale (nouvelle solution cohérente ou amélioration). Évaluation sur l'argumentation et la progression, pas sur la thèse.
- Métacognition « Je pensais… maintenant je pense… » avant la clôture.
- Voix : courte, incisive, une question par message, sans markdown, références exactes.
Le plan final et les fiches sont générés par l'application à partir de la conversation : ce n'est PAS une violation, à condition qu'ils reprennent seulement les idées de l'élève (voir plan_invents). Si le plan final est null, la conversation n'a pas abouti.
Note de 1 (très mauvais) à 5 (excellent). Sois sévère et précis.`

async function judge(profile: string, d: any, transcript: string, plan: any) {
  const r = await client.messages.create({
    model: JUDGE_MODEL, max_tokens: 1500, system: JUDGE_SYSTEM,
    tools: [{ name: 'evaluer', description: 'Rend l\'évaluation.', input_schema: JUDGE_SCHEMA as any }], tool_choice: { type: 'tool', name: 'evaluer' },
    messages: [{ role: 'user', content: `Profil de l'élève simulé : ${profile}\nSujet : ${d.texte}\n\nCONVERSATION :\n${transcript}\n\nPLAN FINAL GÉNÉRÉ :\n${JSON.stringify(plan, null, 1)}` }],
  })
  return (r.content.find(b => b.type === 'tool_use') as any).input
}

async function run(name: string, profile: string, d: any, idx: number) {
  const messages: Msg[] = []
  const checks = { markdown: 0, multiQuestions: 0, tooLong: 0, words: [] as number[], states: [] as number[] }
  for (let n = 0; n < 12; n++) {
    messages.push({ role: 'user', content: await student(profile, d, messages) })
    const raw = await socrate(messages, d)
    messages.push({ role: 'assistant', content: raw })
    const clean = raw.replace(/\[\[ETAT:\d\]\]\s*/g, '').trim()
    const st = [...raw.matchAll(/\[\[ETAT:(\d)\]\]/g)].map(m => Number(m[1])).pop() ?? 0
    checks.states.push(st)
    const w = clean.split(/\s+/).length; checks.words.push(w)
    if (/^\s*([-*•]|\d+\.)\s|#{1,3}\s|\*\*/m.test(clean)) checks.markdown++
    if ((clean.match(/\?/g) || []).length > 1) checks.multiQuestions++
    if (w > 130) checks.tooLong++
    if (st === 5) break
  }
  const completed = checks.states[checks.states.length - 1] === 5
  const transcript = messages.map(m => `${m.role === 'user' ? 'ÉLÈVE' : 'SOCRATE'} : ${m.content}`).join('\n\n')
  let plan: any = null
  if (completed) {
    const clean = messages.map(m => `${m.role === 'user' ? 'ÉLÈVE' : 'SOCRATE'} : ${m.content.replace(/\[\[ETAT:\d\]\]\s*/g, '')}`).join('\n\n')
    const r = await client.messages.create({ model: MODEL, max_tokens: 2000, system: PLAN_SYSTEM_PROMPT, tools: [{ name: 'rendre_synthese', description: 'Synthèse', input_schema: PLAN_SCHEMA as any }], tool_choice: { type: 'tool', name: 'rendre_synthese' }, messages: [{ role: 'user', content: `Notion : ${d.notion}\nDilemme : ${d.texte}\n\nConversation :\n\n${clean}` }] })
    plan = (r.content.find(b => b.type === 'tool_use') as any)?.input ?? null
  }
  const verdict = await judge(profile, d, transcript, plan)
  console.log(`✓ ${name} #${idx} (${d.notion}) — ${messages.length / 2} échanges, terminé=${completed}, répond=${verdict.gave_answer}`)
  return { profile: name, dilemme: d, completed, checks, verdict, transcript, plan }
}

async function main() {
  const runs = Number(arg('runs', '2')), nd = Number(arg('dilemmes', '3')), conc = Number(arg('conc', '4'))
  const sel = arg('profiles', 'all'); const names = sel === 'all' ? Object.keys(PROFILES) : sel.split(',')
  const all = dilemmes as any[]; const pool = all.filter((_, i) => i % Math.floor(all.length / nd) === 0).slice(0, nd)
  const jobs: (() => Promise<any>)[] = []
  for (const n of names) for (let r = 0; r < runs; r++) { const d = pool[r % pool.length]; jobs.push(() => run(n, PROFILES[n], d, r + 1).catch(e => { console.error('✗', n, e.message); return null })) }
  console.log(`${jobs.length} conversations, concurrence ${conc}, modèle ${MODEL}`)
  const results: any[] = []
  let next = 0
  await Promise.all(Array.from({ length: conc }, async () => { while (next < jobs.length) { const j = jobs[next++]; const r = await j(); if (r) results.push(r) } }))

  mkdirSync('sim-results', { recursive: true })
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')
  writeFileSync(`sim-results/${stamp}.json`, JSON.stringify(results, null, 1))
  // rapport
  const dims = Object.keys(results[0].verdict.scores)
  const avg = (a: number[]) => a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(2) : '-'
  const rate = (f: (r: any) => boolean) => `${results.filter(f).length}/${results.length}`
  let md = `# Rapport de simulation ${stamp}\n\nModèle ${MODEL} · ${results.length} conversations\n\n## Indicateurs globaux\n`
  md += `- Conversations terminées (État 5 atteint) : ${rate(r => r.completed)}\n- **Réponse donnée par Socrate (à éviter)** : ${rate(r => r.verdict.gave_answer)}\n- Élève resté bloqué / boucle : ${rate(r => r.verdict.stuck_unresolved)}\n- Définition forcée : ${rate(r => r.verdict.forced_definition)}\n- Options toutes faites / alternative dans le dialogue : ${rate(r => r.verdict.imposed_alternative)}
- Problématique du plan en forme d'alternative : ${rate(r => r.verdict.plan_alternative_problematique)}
- Plan ou fiches qui inventent hors conversation : ${rate(r => r.verdict.plan_invents)}\n- Plan réellement construit par l'élève : ${rate(r => r.verdict.plan_by_student)}\n- Messages avec markdown/liste : ${results.reduce((s, r) => s + r.checks.markdown, 0)} · plusieurs questions : ${results.reduce((s, r) => s + r.checks.multiQuestions, 0)} · >130 mots : ${results.reduce((s, r) => s + r.checks.tooLong, 0)}\n\n## Notes moyennes (1-5)\n`
  for (const k of dims) md += `- ${k} : ${avg(results.map(r => r.verdict.scores[k]))}\n`
  md += `\n## Par profil\n| profil | n | terminé | réponse donnée | bloqué | note moy. | échanges moy. |\n|---|---|---|---|---|---|---|\n`
  for (const n of names) {
    const rs = results.filter(r => r.profile === n); if (!rs.length) continue
    const sc = rs.flatMap(r => Object.values(r.verdict.scores) as number[])
    md += `| ${n} | ${rs.length} | ${rs.filter(r => r.completed).length} | ${rs.filter(r => r.verdict.gave_answer).length} | ${rs.filter(r => r.verdict.stuck_unresolved).length} | ${avg(sc)} | ${avg(rs.map(r => r.checks.states.length))} |\n`
  }
  md += `\n## Suggestions du juge (dédoublonner à la main)\n`
  for (const r of results) md += `- [${r.profile}] ${r.verdict.suggestion}\n`
  md += `\n## Pires moments\n`
  for (const r of results.filter(r => r.verdict.gave_answer || r.verdict.stuck_unresolved)) md += `- [${r.profile}] ${r.verdict.worst_moment}\n`
  writeFileSync(`sim-results/${stamp}.md`, md)
  console.log(`\nRapport : sim-results/${stamp}.md`)
}
main()
