// Qui a apporté quoi : un exemple introduit par Socrate n'est pas rendu à l'élève comme le sien (séance du 31 décembre 2026 : « ton exemple du chien »).
import { norm } from '../socrate/auteurs'
import type { Ligne4 } from './types'

const VIDES = new Set(['avec', 'cette', 'celui', 'celle', 'dans', 'leur', 'mais', 'pour', 'quand', 'sans', 'sont', 'tout', 'toute', 'faux', 'vrai', 'about', 'from', 'that', 'this', 'with', 'where', 'when', 'your'])
const mots = (s: string) => norm(s).match(/[a-z]{4,}/g)?.map(m => m.replace(/s$/, '')) ?? []
const POSSESSIF = /(?<!\p{L})((?:à|de|to|of) )?(ton|tes|your)(?: propres?| own)? (exemples?|examples?)(?!\p{L})(?=([^.!?;]{0,60}))/giu

/** Vrai si le premier mot plein qui suit « ton exemple… » a d'abord été dit par Socrate. Un mot du dilemme, ou jamais dit, ne prouve rien. */
function vientDeSocrate(suite: string, transcript: Ligne4[], dilemme: string): boolean {
  const mot = mots(suite).find(m => !VIDES.has(m))
  if (!mot || mots(dilemme).includes(mot)) return false
  return transcript.find(l => mots(l.texte).includes(mot))?.role === 'socrate'
}

/** Le premier « ton exemple… » attribué à tort dans ce texte, ou null. */
export function exemplePrete(texte: string, transcript: Ligne4[], dilemme: string): string | null {
  for (const m of texte.matchAll(POSSESSIF)) if (vientDeSocrate(m[4], transcript, dilemme)) return (m[0] + m[4]).trim()
  return null
}

/** « grâce à ton exemple du chien » devient « grâce à l'exemple du chien » quand l'exemple vient de Socrate ; « par toi-même » tombe avec lui. */
export function rendreExemples(texte: string, transcript: Ligne4[], dilemme: string): string {
  let corrige = false
  const t = texte.replace(POSSESSIF, (tout, prep: string | undefined, poss: string, nom: string, suite: string) => {
    if (!vientDeSocrate(suite, transcript, dilemme)) return tout
    corrige = true
    const p = (prep ?? '').trim(), maj = !p && /^\p{Lu}/u.test(poss)
    const r = poss.toLowerCase() === 'your' ? `${prep ?? ''}the ${nom}`
      : poss.toLowerCase() === 'ton' ? `${prep ?? ''}l'${nom}`
      : p.toLowerCase() === 'à' ? `aux ${nom}` : p.toLowerCase() === 'de' ? `des ${nom}` : `les ${nom}`
    return maj ? r[0].toUpperCase() + r.slice(1) : r
  })
  return corrige ? t.replace(/ (?:par toi-même|by yourself|on your own)(?=[\s,.])/giu, '') : t
}
