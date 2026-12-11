// Contrôles du code sur chaque réponse de Socrate (spécification §7).
import { auteursCites, horsProgrammeCites, norm, resoudreAuteur } from './auteurs'
import type { Carte } from './cartes'

export type Sortie = { visible: string; auteurTag: string | null; auteur: string | null }

/** Sépare le texte visible de la balise technique [[AUTEUR: …]] (et de toute autre balise [[…]]). */
export function decouper(brut: string): Sortie {
  const m = [...brut.matchAll(/\[\[\s*AUTEUR\s*:\s*([^\]]*)\]\]/gi)].pop()
  const tag = m ? m[1].trim() : null
  const visible = brut.replace(/\[\[[^\]]*\]\]/g, '').replace(/\n{2,}/g, '\n').trim()
  // Balise absente : on déduit l'auteur du texte (un seul auteur du programme nommé), sinon « aucun ».
  const deduit = auteursCites(visible)
  const auteur = tag && !/^aucun$/i.test(tag) ? resoudreAuteur(tag) : !tag && deduit.length === 1 ? deduit[0] : null
  return { visible, auteurTag: tag, auteur }
}

const mots = (s: string) => norm(s).match(/[a-z0-9]+/g) ?? []

const FORMULER = [
  /on (peut|pourrait) (le |la )?(formuler|dire|écrire|ecrire|résumer|resumer)/i,
  /tu (pourrais|peux|devrais) (dire|écrire|ecrire|formuler|répondre|repondre) (que|:|«)/i,
  /ta (partie|premi[eè]re partie|deuxi[eè]me partie|troisi[eè]me partie|p[123])\s*(\d\s*)?(,\s*)?(c'est|ce serait|serait|pourrait être|:)/i,
  /(la|une) bonne réponse (est|serait|c'est)/i,
  /voici (ta|la|une) (réponse|problématique|partie|objection)/i,
  /je te propose de (dire|écrire|formuler)/i,
  /ta (réponse|objection|problématique) (pourrait|devrait) (être|etre|dire)/i,
]

const CITATION_AUTEUR = /\b(a écrit|écrivait|disait|a dit|affirme|affirmait|selon [A-ZÉ][\w'’-]+)\s*:?\s*«/i

export type ContexteControle = {
  carte: Carte
  /** messages de l'élève dans la séance, et texte du dilemme (citations autorisées) */
  eleve: string[]
}

export function controler(brut: string, stop: string | null, ctx: ContexteControle): string[] {
  const d: string[] = []
  const { visible, auteurTag, auteur } = decouper(brut)
  if (!visible) return ['réponse vide']
  if (stop === 'max_tokens') d.push('réponse tronquée (max_tokens)')

  // Une question, en dernière phrase.
  const q = (visible.match(/\?/g) ?? []).length
  const n = mots(visible).length
  if (ctx.carte.sansQuestion) {
    if (q) d.push(`${q} points d'interrogation (aucun attendu)`)
    if (n > 50) d.push(`${n} mots (50 au plus)`)
  } else {
    if (q !== 1) d.push(`${q} points d'interrogation au lieu d'un seul`)
    else if (!/\?\s*[»"]?\s*$/.test(visible)) d.push('la question n\'est pas la dernière phrase')
    if (n > 90) d.push(`${n} mots (90 au plus)`)
  }
  if (/«\s*»|^\s*»/.test(visible)) d.push('citation vide ou guillemet orphelin')
  if (/^\s*([-*•]|\d+[.)])\s|^#{1,6}\s|\*\*|__/m.test(visible)) d.push('markdown ou liste')

  for (const r of FORMULER) if (r.test(visible)) { d.push(`tournure interdite : « ${visible.match(r)![0]} »`); break }

  // Les passages entre « » doivent reprendre les mots de l'élève.
  const vocab = new Set(ctx.eleve.flatMap(mots))
  for (const m of visible.matchAll(/«\s*([^»]+?)\s*»/g)) {
    const ws = mots(m[1]); if (ws.length < 3) continue
    if ((m[1].match(/…|\.\.\./g) ?? []).length >= 2) continue // amorce à compléter (« Je dirais que… parce que… »)
    const trouves = ws.filter(w => vocab.has(w)).length
    if (trouves / ws.length < 0.8) d.push(`citation non tirée des mots de l'élève : « ${m[1].slice(0, 60)} »`)
  }

  // Auteurs.
  const cites = auteursCites(visible)
  const hors = horsProgrammeCites(visible)
  if (hors.length) d.push(`auteur hors programme : ${hors.join(', ')}`)
  if (ctx.carte.auteur === 'interdit' && cites.length) d.push(`auteur interdit à ce tour : ${cites.join(', ')}`)
  if (auteurTag && !/^aucun$/i.test(auteurTag)) {
    if (!auteur) d.push(`auteur de la balise hors programme : ${auteurTag}`)
    else if (!cites.includes(auteur)) d.push(`auteur de la balise absent du texte : ${auteur}`)
  }
  if (auteurTag && /^aucun$/i.test(auteurTag) && cites.length && ctx.carte.auteur !== 'interdit') d.push(`auteur nommé mais balise « aucun » : ${cites.join(', ')}`)
  if (cites.length > 1) d.push(`plusieurs auteurs : ${cites.join(', ')}`)
  if (CITATION_AUTEUR.test(visible)) d.push("citation d'auteur")
  return d
}

/** Contrôles de la problématique du plan : jamais identique au sujet, jamais « A ou B ? ». */
export function controlerProblematique(p: string, sujet: string): string[] {
  const d: string[] = []
  const a = new Set(mots(p)), b = mots(sujet)
  if (b.length && b.filter(w => a.has(w)).length / b.length > 0.85 && mots(p).length <= b.length + 4) d.push('problématique identique au sujet')
  for (const phrase of p.split(/(?<=\?)/)) if (/\?/.test(phrase) && /\sou\s(bien\s)?[^?]*\?/.test(phrase)) d.push('problématique en « A ou B ? »')
  return [...new Set(d)]
}

/** Dernier filet : s'il reste plusieurs questions, ne garder que la dernière (les phrases interrogatives précédentes sont retirées). */
export function garderDerniereQuestion(visible: string): string {
  const phrases = visible.match(/[^.!?…]+(?:[.!?…]+[»"]?|$)/g)?.map(x => x.trim()).filter(Boolean) ?? [visible]
  const iQ = phrases.map((x, i) => (x.includes('?') ? i : -1)).filter(i => i >= 0)
  if (iQ.length <= 1) return visible
  const last = iQ[iQ.length - 1]
  const garde = phrases.slice(0, last + 1).filter((x, i) => i === last || !x.includes('?'))
  return garde.join(' ').trim()
}
