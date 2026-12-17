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

/** Le dilemme à proposer à un élève : celui du jour, ou le suivant de la liste s'il l'a déjà terminé. null s'il les a tous faits. */
export function dilemmePour(faits: number[], date: Date = new Date()): Dilemme | null {
  const depart = rangDuJour(date)
  for (let i = 0; i < SEQUENCE.length; i++) {
    const d = SEQUENCE[(depart + i) % SEQUENCE.length]
    if (!faits.includes(d.id)) return d
  }
  return null
}

export const trouverDilemmeParId = (id: number): Dilemme | undefined => (dilemmes as Dilemme[]).find(d => d.id === id)
