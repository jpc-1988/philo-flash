// Relecture des thèses prêtées aux philosophes, par un second modèle, avant que l'élève les lise (séance du 31 décembre 2026 :
// « Pour Kant, tu peux mentir avec des mots exacts », alors que Kant distingue tromper et mentir). Aucune banque de thèses : JP l'a écartée.
import { auteursCites } from '../socrate/auteurs'
import { appelJSON, schemaStrict, type Journal, type LLM, type RoleConfig } from '../socrate/llm'

export type Verdict = 'exacte' | 'incertaine' | 'fausse'
export type Relecture = { auteur: string; verdict: Verdict; erreur: string; these_exacte: string }
export type ALire = { auteur: string; texte: string }

export const RELECTURE = `Tu es historien de la philosophie. On te donne des textes écrits par un tuteur pour un élève de terminale. Dans chacun, il prête une thèse à un philosophe. Tu contrôles seulement ceci : ce philosophe soutient-il vraiment cette thèse ?

Méthode, pour chaque texte :
1. Isole ce que le tuteur attribue au philosophe : la phrase de thèse, sa reformulation (« autrement dit… ») et ce qu'il en tire pour le cas discuté. Ce que le tuteur dit en son nom, ses exemples et ses questions ne comptent pas.
2. Rappelle-toi ce que ce philosophe soutient sur ce point précis, dans ses textes, et les distinctions qu'il fait.
3. Compare. Les erreurs les plus fréquentes : confondre deux notions que l'auteur distingue ; lui faire approuver ce qu'il combat ; étendre sa thèse à un cas qu'il exclut ; lui prêter la thèse d'un autre, ou une opinion courante, parce qu'elle va dans le sens de l'élève.

Verdict :
- exacte : la thèse est bien la sienne. Une simplification de niveau terminale est exacte tant qu'elle ne renverse rien et n'efface pas une distinction dont dépend le cas discuté. C'est aussi le verdict quand le texte ne lui attribue aucune thèse.
- fausse : il soutient le contraire, distingue ce que le texte confond, ou n'a jamais soutenu cela.
- incertaine : les interprètes sont partagés sur ce point, ou tu ne sais pas le rattacher à un texte précis.
Ne chipote pas : ni le style, ni les nuances absentes, ni le choix de l'auteur ne rendent une thèse fausse.

Pour chaque texte, dans l'ordre et sans en oublier : auteur ; erreur (une phrase, vide si exacte) ; these_exacte (ce qu'il soutient sur ce point, en une phrase simple, sans citation ni titre d'œuvre ; vide si exacte) ; verdict.`

const SCHEMA = schemaStrict({
  relectures: { type: 'array', items: schemaStrict({ auteur: { type: 'string' }, erreur: { type: 'string' }, these_exacte: { type: 'string' }, verdict: { type: 'string', enum: ['exacte', 'incertaine', 'fausse'] } }) },
})

/** Les philosophes nommés dans un message : celui que Socrate déclare, ou ceux du programme que le code y reconnaît. */
export const auteursDe = (reponse: string, declare: string) => declare.trim() || auteursCites(reponse).join(', ')

/** Relit ces textes. Renvoie une relecture par texte, ou null si le modèle n'a pas répondu : une panne de la relecture ne bloque pas la séance. */
export async function relireTheses(llm: LLM, cfg: RoleConfig, sujet: string, textes: ALire[], journal?: Journal): Promise<Relecture[] | null> {
  if (!textes.length) return []
  const contenu = [`SUJET DISCUTÉ : ${sujet}`, ...textes.map((t, i) => `TEXTE ${i + 1}, philosophe : ${t.auteur}\n${t.texte}`)].join('\n\n')
  const r = await appelJSON<{ relectures: Relecture[] }>(llm, 'relecture_these', cfg, RELECTURE, contenu, SCHEMA, journal).catch(e => { console.error('relecture des thèses', e); return null })
  if (r?.relectures?.length !== textes.length) { console.warn('relecture des thèses : pas de réponse exploitable'); return null }
  return r.relectures
}

export type Fiche = { nom: string; these: string; raisonnement: string; comment_utiliser: string }
const CORRECTION = `Tu es professeur de philosophie en terminale. Une fiche remise à un élève prête à un philosophe une thèse qu'il ne soutient pas. Réécris-la pour qu'elle soit juste. Tu tutoies l'élève, en mots simples.
- these : ce que ce philosophe soutient vraiment sur ce point, en une ou deux phrases.
- raisonnement : pourquoi il le pense, en trois ou quatre phrases (50 à 90 mots).
- partie : la partie du plan (1, 2 ou 3) où cette vraie thèse a sa place, comme appui ou comme objection ; 0 si aucune.
- comment_utiliser : deux ou trois phrases (40 à 70 mots) : où le placer, l'exemple de la séance qui l'illustre et, si sa thèse va contre la réponse de l'élève, comment y répondre.
Uniquement ce qui est bien établi chez cet auteur. Pas de citation, pas de titre d'œuvre. Ne dis pas que la fiche a été corrigée.`
const SCHEMA_FICHE = schemaStrict({ these: { type: 'string' }, raisonnement: { type: 'string' }, partie: { type: 'integer', enum: [0, 1, 2, 3] }, comment_utiliser: { type: 'string' } })

/** Réécrit une seule fiche fausse, sans refaire le plan. */
export const corrigerFiche = (llm: LLM, cfg: RoleConfig, sujet: string, plan: string, f: Fiche, r: Relecture, journal?: Journal) =>
  appelJSON<Omit<Fiche, 'nom'> & { partie: number }>(llm, 'relecture_these', cfg, CORRECTION,
    [`SUJET : ${sujet}`, `PLAN DE L'ÉLÈVE :\n${plan}`, `FICHE À CORRIGER (${f.nom}) : ${[f.these, f.raisonnement, f.comment_utiliser].join(' ')}`, `ERREUR : ${remarque(r)}`].join('\n\n'), SCHEMA_FICHE, journal)
    .catch(e => { console.error('correction de fiche', e); return null })

const point = (s: string) => s.trim().replace(/[.\s]*$/, '.')
/** La remarque envoyée au modèle qui a écrit la thèse. */
export const remarque = (r: Relecture) => `La thèse prêtée à ${r.auteur} est ${r.verdict === 'fausse' ? 'fausse' : 'incertaine'} : ${point(r.erreur)}${r.these_exacte.trim() ? ` Ce qu'il soutient : ${point(r.these_exacte)}` : ''}`
