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

export function getDilemmeduJour(date: Date = new Date()): Dilemme {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0)
  const today = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  const dayOfYear = Math.floor((today - start) / 86400000)
  return SEQUENCE[dayOfYear % SEQUENCE.length]
}
