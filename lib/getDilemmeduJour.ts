import dilemmes from '@/data/dilemmes.json'

export type Dilemme = { id: number; notion: string; texte: string }

// Mélange déterministe (même ordre pour tout le monde), puis un dilemme par jour.
function shuffleWithSeed<T>(arr: T[], seed: number): T[] {
  const a = [...arr]
  let s = seed
  for (let i = a.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    const j = s % (i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const SEQUENCE = shuffleWithSeed(dilemmes as Dilemme[], 42)

// Le jour est celui de Paris, comme pour la limite d'un dilemme par jour (fonction SQL jour_paris).
function rangDuJour(date: Date): number {
  const [a, m, j] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(date).split('-').map(Number)
  return Math.floor((Date.UTC(a, m - 1, j) - Date.UTC(a, 0, 0)) / 86400000)
}

export function getDilemmeduJour(date: Date = new Date()): Dilemme {
  return SEQUENCE[rangDuJour(date) % SEQUENCE.length]
}

// Graine tirée de l'identifiant de l'élève : chaque élève a son propre ordre, toujours le même pour lui.
function graine(texte: string): number {
  let h = 2166136261
  for (let i = 0; i < texte.length; i++) h = Math.imul(h ^ texte.charCodeAt(i), 16777619) >>> 0
  return h
}

/**
 * Le dilemme à proposer à un élève : tiré au hasard parmi ceux qu'il n'a pas encore traités, jamais un dilemme déjà fait.
 * Le tirage est propre à l'élève et stable : recharger la page ne change pas le dilemme proposé.
 * Parmi les dilemmes restants, on prend d'abord une notion qu'il a le moins travaillée, pour qu'il les rencontre toutes.
 * null s'il a traité tous les dilemmes.
 */
export function dilemmePour(userId: string, faits: number[]): Dilemme | null {
  const tous = dilemmes as Dilemme[]
  const parNotion = new Map<string, number>()
  for (const d of tous) if (faits.includes(d.id)) parNotion.set(d.notion, (parNotion.get(d.notion) ?? 0) + 1)
  const restants = shuffleWithSeed(tous, graine(userId)).filter(d => !faits.includes(d.id))
  if (!restants.length) return null
  const min = Math.min(...restants.map(d => parNotion.get(d.notion) ?? 0))
  return restants.find(d => (parNotion.get(d.notion) ?? 0) === min)!
}

export const trouverDilemmeParId = (id: number): Dilemme | undefined => (dilemmes as Dilemme[]).find(d => d.id === id)
