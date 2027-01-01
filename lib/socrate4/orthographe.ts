// Dernière lecture du plan, avant affichage : coquilles et signes parasites seulement (séance du 1er janvier 2027 : « réponge »,
// « la taillermesure pour lui-même », un guillemet fermant de trop). Le modèle SIGNALE des mots ; c'est le code qui corrige, mot par mot,
// et seulement si la correction ne peut pas changer une idée. Les phrases de l'élève citées mot pour mot ne passent jamais ici.
import { resoudreAuteur } from '../socrate/auteurs'
import { appelJSON, schemaStrict, type Journal, type LLM, type RoleConfig } from '../socrate/llm'

export type Coquille = { fautif: string; corrige: string }

const CONSIGNE = `Tu relis les épreuves d'un texte remis à un élève. Tu ne signales que les coquilles : un mot qui n'existe pas dans la langue du texte (« réponge » pour « réponse »), ou deux mots collés (« taillermesure » pour « tailler sur mesure »).
Pour chaque coquille : « fautif », le ou les mots fautifs recopiés exactement, sans rien autour ; « corrige », ce qu'il fallait écrire.
Un mot qui existe n'est jamais une coquille, même s'il te paraît mal choisi, trop simple, faux ou mal accordé. Ne touche ni au style, ni à la ponctuation, ni aux noms propres, ni aux idées. Le plus souvent il n'y a rien à signaler : rends alors une liste vide.`
const SCHEMA = schemaStrict({ coquilles: { type: 'array', items: schemaStrict({ fautif: { type: 'string' }, corrige: { type: 'string' } }) } })

const mots = (s: string): string[] => s.toLowerCase().replace(/’/g, "'").match(/\p{L}+/gu) ?? []
const nu = (s: string) => mots(s).join('').normalize('NFD').replace(/\p{M}/gu, '')
function distance(a: string, b: string): number {
  let d = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const e = [i]
    for (let j = 1; j <= b.length; j++) e[j] = Math.min(d[j] + 1, e[j - 1] + 1, d[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    d = e
  }
  return d[b.length]
}
/** Ces mots renversent ou limitent une phrase : ils ne sont ni ajoutés ni retirés. */
const SENS = new Set('ne n pas plus moins jamais sans non ni rien aucun aucune peu sauf contre tout toute tous toutes not no never without nor none only less more all'.split(' '))

/** La correction ne fait-elle que réparer un mot abîmé ? `connus` : les mots employés dans la séance, donc des mots voulus. */
export function correctionSure({ fautif, corrige }: Coquille, connus: Set<string>): boolean {
  const a = mots(fautif), b = mots(corrige), x = nu(fautif), y = nu(corrige)
  if (![fautif, corrige].every(t => /^[\p{L}\p{M}'’ -]+$/u.test(t.trim()))) return false
  if (x.length < 5 || !y || a.length > 2 || b.length > 4 || b.length < a.length) return false
  if (a.every(m => connus.has(m))) return false
  if (a.some(m => SENS.has(m)) || b.some(m => SENS.has(m))) return false
  if (/^\p{Lu}/u.test(fautif.trim()) !== /^\p{Lu}/u.test(corrige.trim()) || resoudreAuteur(fautif) || resoudreAuteur(corrige)) return false
  const separe = b.length > a.length
  // Même mot avec un début ou une fin en plus : « juste » et « injuste », « condamne » et « condamnera », « droit » et « droits ».
  if (!separe && x !== y && (x.startsWith(y) || y.startsWith(x) || x.endsWith(y) || y.endsWith(x))) return false
  if (!separe && x === y) return false // un accent seul peut changer le mot (« juge », « jugé »)
  return distance(x, y) <= (separe ? 3 : Math.min(2, Math.floor(x.length / 4)))
}

const echappe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const appliquer = (t: string, cs: Coquille[]) => cs.reduce((u, c) => u.replace(new RegExp(`(?<!\\p{L})${echappe(c.fautif.trim())}(?!\\p{L})`, 'gu'), () => c.corrige.trim()), t)

/** Guillemets droits ou courbes : mis en guillemets français s'ils vont par deux ; celui qui reste seul est retiré. */
export function guillemets(t: string, en = false): string {
  if (en) return (t.match(/[“”"]/g) ?? []).length % 2 ? t.replace(/[“”"](?=[^“”"]*$)/, '') : t
  return t.replace(/[“”"]\s*([^“”"«»]*?)\s*[“”"]/g, '« $1 »').replace(/[“”"]/g, '')
}

const DELAI = 8_000
/** Les coquilles de ces textes, déjà filtrées. Une panne ou un modèle trop lent ne retarde pas le plan : il s'affiche tel quel. */
export async function chercherCoquilles(llm: LLM, cfg: RoleConfig, textes: string[], seance: string, journal?: Journal): Promise<Coquille[]> {
  const contenu = textes.filter(t => t.trim()).join('\n')
  if (!contenu) return []
  let minuteur: ReturnType<typeof setTimeout> | undefined
  const r = await Promise.race([
    appelJSON<{ coquilles: Coquille[] }>(llm, 'orthographe', cfg, CONSIGNE, `TEXTE :\n${contenu}`, SCHEMA, journal).catch(e => { console.error('orthographe', e); return null }),
    new Promise<null>(ok => { minuteur = setTimeout(() => ok(null), DELAI) }),
  ])
  clearTimeout(minuteur)
  const vues = Array.isArray(r?.coquilles) ? r.coquilles : [], connus = new Set(mots(seance))
  const sures = vues.filter(c => contenu.includes(c.fautif.trim()) && correctionSure(c, connus))
  if (vues.length) console.log(`orthographe : ${sures.length} coquille(s) corrigée(s), ${vues.length - sures.length} proposition(s) refusée(s)`)
  return sures
}

/** Corrige ces champs, et eux seuls. */
export function corrigerChamps<T extends object>(x: T, cles: (keyof T)[], cs: Coquille[], en = false): T {
  return { ...x, ...Object.fromEntries(cles.map(k => [k, guillemets(appliquer(String(x[k] ?? ''), cs), en)])) }
}
