// Plan final v4 : retrace le parcours réel de l'élève et montre comment il se transcrit en plan de bac.
// Même forme que le plan v3 (PlanV3) pour que l'affichage, la sauvegarde et les archives ne changent pas.
import { resoudreAuteur } from '../socrate/auteurs'
import { controlerProblematique } from '../socrate/check'
import { appelJSON, schemaStrict, structureAvalee, type Journal, type LLM } from '../socrate/llm'
import type { PartieV3, PlanV3 } from '../socrate/plan'
import { EXIGENCE_BAC } from '../socrate/textes'
import type { Dilemme } from '../socrate/types'
import { transcriptTexte, type Config4 } from './dialogue'
import { controlerProblematiqueEn, EXIGENCE_BAC_EN, LABELS_EN, PLAN_ANGLAIS } from './anglais'
import { rendreExemples } from './attribution'
import { corrigerFiche, relireTheses, type Fiche } from './theses'
import { chercherCoquilles, corrigerChamps } from './orthographe'
import type { Etat4 } from './types'

const PLAN4 = `Tu rédiges le plan de dissertation qui clôt une séance entre Socrate et un élève de terminale. Tu t'adresses à l'élève (tutoiement).

BUT : lui montrer que le chemin qu'il vient de parcourir EST un plan de dissertation de baccalauréat. Le plan retrace son parcours réel, fidèlement, et le traduit dans la forme attendue au bac.

FIDÉLITÉ, avant tout :
- Chaque partie part d'une phrase de l'élève, recopiée MOT POUR MOT depuis la séance (tu peux couper, jamais modifier ni compléter). Choisis la phrase où il exprime le mieux l'idée de cette partie.
- La partie 3 est sa réponse finale, celle qu'il a donnée en une phrase au bilan si elle existe, avec ses conditions et ses nuances. Ne la renverse pas, ne la durcis pas, ne lui ajoute pas de raison qu'il n'a pas donnée.
- « formulation » : la même idée, écrite comme dans une copie de bac (une à deux phrases, correctes et précises). Tu corriges la langue, pas le sens.
- Si un moment n'a vraiment pas eu lieu dans la séance, mets phrase_eleve et formulation à vide pour cette partie : n'invente rien.

ORIGINE de chaque partie, honnêtement :
- eleve_seul : l'idée vient de lui sans que Socrate l'ait formulée.
- avec_aide : Socrate a apporté un cas ou une question qui l'a mis sur la voie, et l'élève a formulé l'idée.
- apportee_par_socrate : Socrate a formulé l'objection ou la piste, et l'élève l'a reprise ou discutée.
En cas de doute entre eleve_seul et avec_aide, choisis avec_aide. Un exemple appartient à celui qui l'a introduit le premier dans la séance : si c'est Socrate, écris « l'exemple du chien », jamais « ton exemple du chien » ni « tu as trouvé par toi-même », dans aucun champ.

TRADUCTION EN PLAN DE BAC :
- titre : le titre de la partie comme dans un plan de copie (court, sous forme d'affirmation).
- role : une phrase qui explique à l'élève ce que cette partie fait dans la dissertation et comment elle répond à la précédente (« Ta deuxième partie montre que… ce qui oblige à… »).
- nature de la partie 2 : « fausse » si l'objection renverse la première réponse, « limites » si elle en montre seulement les limites. Nature de la partie 3 : « nouvelle_solution » si la partie 2 est « fausse » ; « amelioration » (la première réponse précisée, limitée ou mieux fondée) si elle est « limites ».
- problematique : le problème que pose LE SUJET, tel que la réflexion de l'élève l'a fait apparaître. Elle porte sur les notions du sujet et sur rien d'autre : un cas particulier rencontré en chemin (un exemple, une situation imaginée par Socrate ou par l'élève) n'entre pas dans la problématique. Les distinctions trouvées pendant la discussion (par exemple faits et valeurs) non plus : elles sont des résultats, leur place est dans les parties. La problématique se pose AVANT la réflexion, avec les mots du sujet : elle dit pourquoi la question est difficile, pas ce que l'élève a découvert pour y répondre. Vérifie : quelqu'un qui lirait seulement le sujet doit reconnaître dans ta question une difficulté de ce sujet. Jamais identique au sujet, jamais de la forme « A ou B ? ». Une seule question (pas deux reliées par « et »), 30 mots au plus.

AUTEURS : ceux dont Socrate a présenté la pensée dans la séance, et ceux que l'élève a lui-même cités en expliquant correctement leur idée (pas un nom simplement mentionné, pas une idée attribuée à tort : dans le doute, pas de fiche). Un poète ou un romancier n'est pas un philosophe : ni fiche, ni « auteur » d'une partie. Pour chacun, une fiche assez développée pour qu'il puisse s'en servir dans une copie : « these » : sa thèse telle qu'elle a été dite dans la séance, en une ou deux phrases, dans les termes de l'auteur et non dans ceux du cas discuté (pas de « pilule » ni de « potes » prêtés à Aristote). « contextualisation » : son époque seulement, en une courte phrase, sans nommer de courant ni d'école. « raisonnement » : pourquoi il le pense, en trois ou quatre phrases simples (50 à 90 mots) : l'argument qui mène à la thèse, et la notion clé expliquée en mots de tous les jours. « comment_utiliser » : en deux ou trois phrases (40 à 70 mots), dans quelle partie le placer et l'exemple de la séance qui l'illustre. N'ajoute ni limite ni objection à l'auteur. Uniquement ce qui est canonique et bien établi chez cet auteur : pas de citation entre guillemets, pas de titre d'œuvre dont tu n'es pas certain. Si tu n'es pas sûr d'un point, reste plus court plutôt que d'inventer. N'attribue à un auteur ni image ni exemple qui ne sont pas de lui : une comparaison trouvée par Socrate pendant la séance (« confier le poulailler au loup ») s'écrit comme une illustration (« on peut l'illustrer ainsi… »), jamais comme la pensée de l'auteur. « auteur » d'une partie : le nom de l'auteur rencontré à ce moment-là, qu'il ait été présenté par Socrate ou mobilisé par l'élève lui-même pour soutenir cette partie ; un seul nom, le plus important pour cette partie ; sinon une chaîne vide. « point_a_travailler » ne reproche jamais à l'élève une question qu'il a soulevée et que la séance n'a pas traitée.

BILAN, à partir de ses trois réponses de fin de séance (mets ses réponses au propre : une phrase complète et correcte, sans « euh », « ben », « genre » ni points d'interrogation d'hésitation, à la première personne, avec ses mots à lui et à son niveau de langue ; n'ajoute aucune idée, aucune raison, aucun terme savant qu'il n'a pas employé ; vide si la question n'a pas été posée) : pensee_avant, pensee_apres, declic (ce qui l'a aidé à passer de l'une à l'autre).
point_fort : une phrase, précise, sur ce qu'il a réussi dans cette séance. point_a_travailler : une phrase, précise et utile, sur ce qu'il peut améliorer la prochaine fois, tirée de CETTE séance (un endroit précis où son raisonnement pouvait aller plus loin), pas un conseil de méthode valable pour n'importe quelle copie (« annonce l'idée au début de chaque partie »). Nomme l'endroit et la question qui y reste ouverte, jamais ce qui y répond : pas de « tu pourrais dire que… » suivi de l'idée manquante, c'est à l'élève de la chercher. Il ne contredit jamais ce que la séance a encouragé : ne reproche pas à un élève de mobiliser des auteurs, ni d'avoir discuté ceux que Socrate lui a apportés. Pas de compliment général.`

type Sortie = {
  problematique: string
  parties: { titre: string; nature: string; phrase_eleve: string; formulation: string; origine: string; role: string; auteur: string }[]
  auteurs: { nom: string; these: string; contextualisation: string; raisonnement: string; comment_utiliser: string }[]
  pensee_avant: string; pensee_apres: string; declic: string; point_fort: string; point_a_travailler: string
}
const partie = schemaStrict({
  titre: { type: 'string' }, nature: { type: 'string', enum: ['reponse_simple', 'fausse', 'limites', 'nouvelle_solution', 'amelioration'] },
  phrase_eleve: { type: 'string' }, formulation: { type: 'string' }, origine: { type: 'string', enum: ['eleve_seul', 'avec_aide', 'apportee_par_socrate'] },
  role: { type: 'string' }, auteur: { type: 'string' },
})
const SCHEMA = schemaStrict({
  problematique: { type: 'string' },
  parties: { type: 'array', items: partie },
  auteurs: { type: 'array', items: schemaStrict({ nom: { type: 'string' }, these: { type: 'string' }, contextualisation: { type: 'string' }, raisonnement: { type: 'string' }, comment_utiliser: { type: 'string' } }) },
  pensee_avant: { type: 'string' }, pensee_apres: { type: 'string' }, declic: { type: 'string' }, point_fort: { type: 'string' }, point_a_travailler: { type: 'string' },
})
const SCHEMA_CORRECTION = schemaStrict({
  problematique: { type: 'string' },
  parties: { type: 'array', items: schemaStrict({ titre: { type: 'string' }, phrase_eleve: { type: 'string' }, formulation: { type: 'string' } }) },
})

const LABELS = ['Partie 1 · ta première réponse', 'Partie 2 · ce qui la met en difficulté', 'Partie 3 · ta réponse finale']
const NATURES: PartieV3['nature'][][] = [['reponse_simple'], ['fausse', 'limites'], ['nouvelle_solution', 'amelioration']]
/** Retire les débris de structure que le modèle laisse parfois en fin de champ (« } », « ]}], », « }]}</br> »). Le « ] » d'une coupe « […] » est gardé. */
export const net = (s: string): string => {
  const t = s.replace(/(?:[\s}{\[,]|(?<!…|\.\.\.)\]|<\/?[a-z][^<>]*>)+$/i, '').trim()
  // Un guillemet droit resté seul en fin de texte (fiche Kant du 1er janvier 2027 : « … sans l'autoriser." »).
  return t.endsWith('"') && t.split('"').length % 2 === 0 ? net(t.slice(0, -1)) : t
}
/** Le même nettoyage sur tous les champs de texte du plan. */
const nettoyer = <T,>(x: T): T => typeof x === 'string' ? net(x) as T : Array.isArray(x) ? x.map(nettoyer) as T
  : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, nettoyer(v)])) as T : x
const plat = (s: string) => s.replace(/\s+/g, ' ').replace(/[’]/g, "'").replace(/^[«"\s]+|[»"\s]+$/g, '').trim().toLowerCase()

export async function genererPlan4(llm: LLM, cfg: Config4, dilemme: Dilemme, etat: Etat4, journal?: Journal): Promise<PlanV3 | null> {
  const en = etat.langue === 'en'
  const systeme = en ? `${PLAN4}\n\n${PLAN_ANGLAIS}` : PLAN4
  const labels = en ? LABELS_EN : LABELS
  const eleve = etat.transcript.filter(l => l.role === 'eleve').map(l => plat(l.texte))
  const rencontres = [...new Set(etat.transcript.map(l => l.auteur).filter((a): a is string => !!a))]
  const NOMS_APPORTS = { cas_concret: 'un cas', objection: "l'objection", piste_de_reponse: 'une piste de réponse', auteur: 'un auteur' } as const
  const apports = etat.transcript.flatMap(l => l.role === 'socrate' && l.apport && l.apport !== 'aucun' ? [`- ${NOMS_APPORTS[l.apport]} : ${l.texte.slice(0, 160)}…`] : [])
  const contenu = (note?: string) => [
    `SUJET (${dilemme.notion}) : ${dilemme.texte}`,
    'SÉANCE :', transcriptTexte(etat.transcript),
    `AUTEURS PRÉSENTÉS PAR SOCRATE (d'après ses propres déclarations) : ${rencontres.join(', ') || 'aucun'}`,
    "Les auteurs cités par l'élève sont à relever dans ses propres messages.",
    apports.length ? `CE QUE SOCRATE A APPORTÉ LUI-MÊME (d'après ses propres déclarations) :\n${apports.join('\n')}` : '',
    etat.fin === 'garde_fou' ? 'La séance a été interrompue avant la fin : ne complète pas ce qui manque.' : '',
    note ? `REMARQUES SUR TA PREMIÈRE VERSION, à corriger : ${note}` : '',
  ].filter(Boolean).join('\n\n')

  /** Les morceaux de la phrase (entre les coupes « … ») sont-ils mot pour mot dans UN message de l'élève, dans l'ordre ? Pris dans plusieurs
   *  messages, ou réduits à un mot, ils pourraient composer une phrase qu'il n'a jamais dite. */
  const messageDe = (phrase: string): number => {
    const morceaux = plat(phrase).split(/\[(?:…|\.\.\.)\]|…|\.\.\./).map(x => x.trim().replace(/^[,;:.\s]+|[,;:.\s]+$/g, '')).filter(Boolean)
    if (!morceaux.length || (morceaux.length > 1 && morceaux.some(x => !x.includes(' ')))) return -1
    return eleve.findIndex(m => { let i = 0; return morceaux.every(x => { const j = m.indexOf(x, i); i = j + x.length; return j >= 0 }) })
  }
  const motPourMot = (phrase: string) => messageDe(phrase) >= 0
  /** « Trouvée sans aide » est retiré quand Socrate déclare avoir formulé l'objection (partie 2) ou une piste de réponse (partie 3) avant cette phrase. */
  const origine = (p: Sortie['parties'][number], i: number): PartieV3['origine'] => {
    if (p.origine !== 'eleve_seul' || i === 0) return p.origine as PartieV3['origine']
    const k = messageDe(p.phrase_eleve), cherche = i === 1 ? 'objection' : 'piste_de_reponse'
    let n = 0
    for (const l of etat.transcript) { if (l.role === 'eleve') { if (n++ === k) break } else if (l.apport === cherche) return 'avec_aide' }
    return 'eleve_seul'
  }
  const rendre = (t: string) => rendreExemples(t, etat.transcript, dilemme.texte)
  const defauts = (s: Sortie): string[] => {
    const d: string[] = []
    if (s.parties.length !== 3) d.push('Il faut exactement trois parties.')
    s.parties.forEach((p, i) => { if (p.phrase_eleve.trim() && !motPourMot(p.phrase_eleve)) d.push(`Partie ${i + 1} : « ${p.phrase_eleve} » n'est pas mot pour mot dans les messages de l'élève.`) })
    // Une réponse donnée au bilan mais absente de sa partie : le plan dirait « pas abordée » à un élève qui a répondu.
    for (const [i, dit] of [[0, s.pensee_avant], [2, s.pensee_apres]] as const)
      if (s.parties[i] && !s.parties[i].phrase_eleve.trim() && dit.trim()) d.push(`Partie ${i + 1} : phrase_eleve et formulation sont vides, alors que l'élève a donné ${i ? 'une réponse finale' : 'une première réponse'} (« ${dit} »). Recopie sa phrase mot pour mot depuis la séance, et vérifie que le titre dit bien SA position, pas la position contraire.`)
    d.push(...(en ? controlerProblematiqueEn(s.problematique, dilemme.texte) : controlerProblematique(s.problematique, dilemme.texte)))
    return d
  }
  const rediger = async (note?: string) => { const x = await appelJSON<Sortie>(llm, 'plan', cfg.plan, systeme, contenu(note), SCHEMA, journal); return x && nettoyer(x) }
  const corriger = async (s: Sortie, d: string[]): Promise<Sortie | null> => {
    const extrait = { problematique: s.problematique, parties: s.parties.map(p => ({ titre: p.titre, phrase_eleve: p.phrase_eleve, formulation: p.formulation })) }
    const x = await appelJSON<typeof extrait>(llm, 'plan', { ...cfg.plan, effort: 'low' }, systeme,
      `${contenu()}\n\nPASSAGES DE TON PLAN À CORRIGER :\n${JSON.stringify(extrait, null, 1)}\n\nDÉFAUTS : ${d.join(' ')}\n\nRends ces mêmes passages, dans le même ordre. Corrige seulement les défauts signalés et recopie le reste sans y toucher.`, SCHEMA_CORRECTION, journal)
    return x?.parties.length === 3 ? { ...s, problematique: net(x.problematique), parties: s.parties.map((p, i) => ({ ...p, ...nettoyer(x.parties[i]) })) } : null
  }
  let s = await rediger()
  let restants = s ? defauts(s) : []
  if (s && restants.length) {
    // Une réécriture qui échoue (délai, panne) ne doit pas faire perdre la première version.
    // Trois parties sont là : seuls la problématique et les passages fautifs sont repris (3 à 5 s), le reste du plan n'est pas réécrit (20 s).
    const r = await (s.parties.length === 3 ? corriger(s, restants) : rediger(restants.join(' '))).catch(e => { console.error('plan4, réécriture', e); return null })
    if (r && defauts(r).length <= restants.length) { s = r; restants = defauts(r) }
  }
  if (!s || s.parties.length < 3) return null
  // Les fiches restent dans les archives et servent en copie : chaque thèse est relue. Une fiche fausse est corrigée seule, relue, et retirée si elle reste fausse.
  const relireFiches = (f: Fiche[]) => relireTheses(llm, cfg.relecture, dilemme.texte, f.map(a => ({ auteur: a.nom, texte: [a.these, a.raisonnement, a.comment_utiliser].join('\n') })), journal)
  const canon = (n: string) => resoudreAuteur(n) ?? n.trim()
  // Orthographe : lue en même temps que les thèses, donc presque sans attente. La phrase de l'élève, les noms et les choix n'y passent pas.
  const PARTIE = ['titre', 'formulation', 'role'] as const, FICHE = ['these', 'contextualisation', 'raisonnement', 'comment_utiliser'] as const
  const BILAN = ['problematique', 'pensee_avant', 'pensee_apres', 'declic', 'point_fort', 'point_a_travailler'] as const
  const brut = s, seance = [dilemme.texte, ...etat.transcript.map(l => l.texte)].join(' ')
  const coquilles = (textes: string[]) => chercherCoquilles(llm, cfg.v3.classifieur, textes, seance, journal)
  const fiche = (a: Sortie['auteurs'][number]) => FICHE.map(k => a[k])
  const planLu = s, [lues, fautes] = await Promise.all([relireFiches(s.auteurs),
    coquilles([...BILAN.map(k => brut[k]), ...brut.parties.flatMap(p => PARTIE.map(k => p[k])), ...brut.auteurs.flatMap(fiche)])])
  const resume = s.parties.map((p, i) => `${i + 1}. ${p.titre} : ${p.formulation}`).join('\n')
  s.auteurs = (await Promise.all(s.auteurs.map(async (a, i) => {
    const r = lues?.[i]
    if (!r || r.verdict === 'exacte') return a
    const c = await corrigerFiche(llm, cfg.relecture, dilemme.texte, resume, a, r, journal)
    const neuve = c && nettoyer({ ...a, these: c.these, raisonnement: c.raisonnement, comment_utiliser: c.comment_utiliser })
    const [relue, autres] = neuve && !structureAvalee(neuve, SCHEMA) ? await Promise.all([relireFiches([neuve]), coquilles(fiche(neuve))]) : [null, []]
    const juste = !!neuve && relue?.[0]?.verdict === 'exacte'
    fautes.push(...autres)
    if (!juste && r.verdict === 'incertaine') return a
    for (const p of planLu.parties) if (canon(p.auteur) === canon(a.nom)) p.auteur = ''
    if (!juste) { console.warn('plan4 : une fiche retirée, thèse fausse après correction'); return null }
    const p = planLu.parties[c!.partie - 1]
    if (p && !p.auteur.trim()) p.auteur = a.nom
    return neuve
  }))).filter((a): a is Sortie['auteurs'][number] => !!a)
  s = { ...corrigerChamps(s, [...BILAN], fautes, en), parties: s.parties.map(p => corrigerChamps(p, [...PARTIE], fautes, en)), auteurs: s.auteurs.map(a => corrigerChamps(a, [...FICHE], fautes, en)) }
  if (restants.length) console.warn(`plan4 : ${restants.length} défaut(s) restant(s) après réécriture`) // sans le détail : il cite l'élève

  // Méthode de JP : première réponse fausse, donc solution nouvelle ; seulement limitée, donc améliorée. Le modèle mêlait les deux.
  const suite = s.parties[1].nature === 'fausse' ? 'nouvelle_solution' : 'amelioration'
  const parties: PartieV3[] = s.parties.slice(0, 3).map((p, i) => {
    // Phrase toujours infidèle après la réécriture : gardée pour savoir que la partie a eu lieu, mais jamais affichée entre guillemets
    // comme une parole de l'élève. Sans version rédigée à montrer à la place, la partie est laissée à formuler.
    const exacte = motPourMot(p.phrase_eleve)
    const phrase = exacte || p.formulation.trim() ? p.phrase_eleve.trim() || null : null
    const nature = i === 2 ? suite : (NATURES[i].includes(p.nature as PartieV3['nature']) ? p.nature : NATURES[i][NATURES[i].length - 1]) as PartieV3['nature']
    const auteur = p.auteur.trim() ? (en ? null : resoudreAuteur(p.auteur)) ?? p.auteur.trim() : '—'
    return {
      label: labels[i], nature, phrase_eleve: phrase, exemple: phrase ? p.formulation.trim() || null : null, auteur,
      proposee: p.origine === 'apportee_par_socrate', titre: p.titre.trim(), argument: p.formulation.trim(),
      origine: origine(p, i), role: rendre(p.role.trim()), ...(exacte ? {} : { citation_inexacte: true }),
    }
  })
  const seul = parties.flatMap((p, i) => p.phrase_eleve && p.origine === 'eleve_seul' ? [labels[i]] : [])
  const aide = parties.flatMap((p, i) => p.phrase_eleve && p.origine === 'avec_aide' ? [labels[i]] : [])
  const apporte = parties.flatMap((p, i) => p.phrase_eleve && p.origine === 'apportee_par_socrate' ? [labels[i]] : [])
  return {
    version: 3,
    plan_dissertation: { version: 3, problematique: s.problematique.trim(), parties },
    pensee_avant: s.pensee_avant.trim(), pensee_apres: s.pensee_apres.trim(), declic: s.declic.trim() || null,
    point_fort: rendre(s.point_fort.trim()), point_a_travailler: rendre(s.point_a_travailler.trim()), exigence_bac: en ? EXIGENCE_BAC_EN : EXIGENCE_BAC,
    fiches_philosophes: s.auteurs.map(a => ({ nom: (en ? null : resoudreAuteur(a.nom)) ?? a.nom.trim(), these_dans_discussion: a.these, contextualisation: [a.contextualisation, a.raisonnement].filter(Boolean).join(' '), comment_utiliser: rendre(a.comment_utiliser) })),
    bilan: { seul, aide, derniers_recours: apporte },
    defauts_plan: restants,
  }
}
