// Machine à états du dialogue, côté serveur : le code décide quel état Socrate doit émettre
// et à quel palier d'aide il se trouve ; le prompt ne fait qu'exécuter la consigne.
// États : 1 Accroche · 2 Problématisation · 3 Construction du plan · 4 Métacognition (3 questions) · 5 Clôture.

export type Msg = { role: 'user' | 'assistant'; content: string }

const MIN: Record<number, number> = { 1: 1, 2: 1, 3: 3, 4: 3, 5: 1 }
const MAX: Record<number, number> = { 1: 2, 2: 3, 3: 5, 4: 3, 5: 1 }
const FORCE_METACOG_AT = 7 // au 7e message élève, on passe à la métacognition (4 messages, marge de 2 sur 12)

const STUCK = /(je (ne )?sais (pas|plus)|jsp|aucune id[ée]e|pas d['’]id[ée]e|je (ne )?vois pas|je (ne )?comprends pas|sais pas|bloqu[ée]|idk|i don'?t know|^\s*\?+\s*$|^\s*(oui|non|ok|bof|peut-?[êe]tre|hmm+)\s*[.!]?\s*$)/i

function isStuck(text: string) {
  const words = text.trim().split(/\s+/).filter(Boolean).length
  return STUCK.test(text) || words <= 3
}

function etatOf(raw: string): number | null {
  const all = [...raw.matchAll(/\[\[ETAT:(\d)\]\]/g)]
  return all.length ? Number(all[all.length - 1][1]) : null
}

export function computeDirective(messages: Msg[]): string {
  const nUser = messages.filter(m => m.role === 'user').length
  const assistant = messages.filter(m => m.role === 'assistant').map(m => etatOf(m.content)).filter((e): e is number => e !== null)

  // état et nombre de messages consécutifs de Socrate dans cet état
  const cur = assistant.length ? assistant[assistant.length - 1] : null
  let k = 0
  for (let i = assistant.length - 1; i >= 0 && assistant[i] === cur; i--) k++

  let next: number
  let mode: 'rester' | 'avancer' | 'libre'
  if (cur === null) { next = 1; mode = 'rester' }
  else if (cur === 5) { next = 5; mode = 'rester' }
  else if (cur === 4) { next = k < 3 ? 4 : 5; mode = 'rester' }
  else if (nUser >= FORCE_METACOG_AT) { next = 4; mode = 'avancer' }
  else if (k < MIN[cur]) { next = cur; mode = 'rester' }
  else if (k >= MAX[cur]) { next = (cur as number) + 1; mode = 'avancer' }
  else { next = cur; mode = 'libre' }

  const lines: string[] = []
  if (mode === 'libre') {
    lines.push(`ÉTAT : tu es en état ${cur} (message ${k + 1} dans cet état). Tu peux rester en état ${cur} ou passer à l'état ${(cur ?? 0) + 1} si les critères de sortie de l'état ${cur} sont remplis. Émets le marqueur correspondant.`)
  } else if (next === 4) {
    const q = cur === 4 ? k + 1 : 1
    lines.push(`ÉTAT : émets [[ETAT:4]]. Tu poses la question de métacognition n°${q} sur 3 (voir l'état 4).${q === 1 ? " La construction du plan est terminée pour aujourd'hui, même si elle est incomplète : ignore les critères de sortie de l'état 3 et ne continue PAS à travailler le plan." : ''}`)
  } else {
    lines.push(`ÉTAT : émets [[ETAT:${next}]].`)
  }

  // paliers d'aide : élèves consécutivement bloqués (jamais la réponse, mais jamais de blocage éternel)
  let stuck = 0
  const users = messages.filter(m => m.role === 'user')
  for (let i = users.length - 1; i >= 0 && isStuck(users[i].content); i--) stuck++
  if (next !== 5 && stuck > 0) {
    const palier = Math.min(stuck, 3)
    lines.push(`BLOCAGE : l'élève est bloqué depuis ${stuck} message(s). Applique le palier d'aide ${palier} (voir ÉLÈVE BLOQUÉ).`)
  }
  return lines.join('\n')
}
