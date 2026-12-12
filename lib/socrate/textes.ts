// Textes fixes écrits par le code (sans appel au modèle).
// Les textes marqués PROVISOIRE_JP attendent la rédaction de JP (spécification §12).
import type { Etat, Fin, Qualification } from './types'

/** Ouverture (décidé par JP). Variantes pour éviter la répétition d'une séance à l'autre. */
export const OUVERTURES = [
  "À chaud, tu répondrais quoi ? Donne-moi ta première idée, même brouillonne, et ce qui te fait pencher de ce côté.",
  "Première réaction, sans réfléchir trop longtemps : tu répondrais quoi ? Dis-moi aussi ce qui te fait pencher de ce côté.",
  "Avant toute chose, ton intuition : tu répondrais quoi, et pourquoi tu penches de ce côté, même si c'est brouillon ?",
]
export const ouverture = (dilemmeId: number) => OUVERTURES[dilemmeId % OUVERTURES.length]

/** Cite l'élève entre « », mot pour mot ; au-delà de 30 mots, on coupe et on marque la coupe par « … ». */
export function citer(s: string, max = 30): string {
  const t = s.trim().replace(/^[«"\s]+|[»"\s]+$/g, '')
    // hésitations et excuses en tête, ponctuation finale (le texte du code ajoute la sienne après »)
    .replace(/^((euh+|bah|ben|bon|alors|ouais|genre|désolée?|pardon|franchement|je sais pas( trop)?( mais)?)[\s.,…!]*)+/i, '')
    .replace(/[\s.!…]+$/, '')
  const w = t.split(/\s+/)
  return `« ${w.length > max ? w.slice(0, max).join(' ').replace(/[,;:.]+$/, '') + '…' : t} »`
}
const g = (s: string) => citer(s)

/** Geste 1 de l'étape 1 (décidé par JP) : citer, « c'est ton point de départ », question qui ouvre la P2. Écrit par le code. */
export const avancerP1 = (p1: string, n: number, proposee = false) => proposee
  ? `Partons de l'idée que je t'ai proposée : ${citer(p1)}. Vois-tu une situation où elle te mettrait mal à l'aise ?`
  : n % 2
  ? `${citer(p1)} : voilà ton point de départ. Vois-tu une situation où cette réponse te mettrait mal à l'aise ?`
  : `Tu dis : ${citer(p1)}. C'est ton point de départ. Vois-tu une situation où ta réponse te mettrait mal à l'aise ?`

/** Entrée en étape 3 (décidé par JP) : rappel de P1 et de l'objection, puis question selon la branche. */
const deSocrate = (etat: Etat, p: 'p1' | 'p2' | 'p3', phrase: string | null) => !!phrase && etat.dernierRecours[p] === phrase

export function entreeP3(etat: Etat): string {
  const debut = deSocrate(etat, 'p1', etat.p1) ? `Pour commencer, je t'ai proposé : ${g(etat.p1 ?? '')}.` : `Tu as d'abord répondu : ${g(etat.p1 ?? '')}.`
  const obj = deSocrate(etat, 'p2', etat.objection) ? `Puis je t'ai proposé une objection : ${g(etat.objection ?? '')}.` : `Puis tu as objecté : ${g(etat.objection ?? '')}.`
  const rappel = `${debut} ${obj}`
  const ton = deSocrate(etat, 'p2', etat.objection) ? 'cette' : 'ton'
  return etat.qualification === 'fausse'
    ? `${rappel} Si ta première réponse ne tient pas, que répondrais-tu maintenant, en tenant compte de ${ton} objection ?`
    : `${rappel} Comment reformulerais-tu ta première réponse pour qu'elle résiste à ${ton} objection ?`
}

/** Métacognition (décidé par JP) : rappel avant/après, une seule question. */
export function metacognition(etat: Etat): string {
  // Jamais « tu penses » devant une phrase de Socrate (série de 90 : propositions refusées attribuées à l'élève).
  const avant = deSocrate(etat, 'p1', etat.p1) ? `Au début, je t'ai proposé : ${g(etat.p1 ?? '')}.` : `Au début, tu pensais : ${g(etat.p1 ?? '')}.`
  if (deSocrate(etat, 'p3', etat.finale) && etat.refus?.p3)
    return `Merci. ${avant} Pour la fin, je t'ai proposé une réponse que tu n'as pas reprise à ton compte, et c'est ton droit. Qu'est-ce qui, pour toi, reste à régler dans ce dilemme ?`
  const apres = deSocrate(etat, 'p3', etat.finale) ? `Maintenant, tu as accepté : ${g(etat.finale ?? '')}.` : `Maintenant, tu penses : ${g(etat.finale ?? '')}.`
  return `Merci. ${avant} ${apres} Entre les deux, qu'est-ce qui t'a fait bouger ?`
}

export const RELANCE_METACOG = "Il n'y a pas de mauvaise réponse ici : une idée, un exemple, une objection… Qu'est-ce qui a compté pour toi ?"

/** Derniers recours : le code compose la phrase autour de la proposition. */
export const dernierRecoursTexte = (partie: 'p1' | 'p2' | 'p3', proposition: string) => {
  const p = proposition.trim()
    // le modèle recopie parfois la formule d'introduction : on l'enlève pour ne pas la doubler
    .replace(/^(beaucoup de gens (pensent|r[ée]pondent|disent)|certains (objectent|disent|pensent)|on pourrait dire)\s+/i, '')
    .replace(/^qu[e']\s*/i, '').replace(/[.!?…\s]+$/, '')
  return partie === 'p1' ? `Beaucoup de gens répondent que ${p}. Tu es d'accord ?`
    : partie === 'p2' ? `Certains objectent que ${p}. Tu en penses quoi ?`
    : `On pourrait dire que ${p}. Tu signerais ?`
}

/** PROVISOIRE_JP : texte de clôture et variantes. */
export function cloture(etat: Etat, fin: Fin, qualif: Qualification | null): string {
  if (fin === 'recadrage') return "On va s'arrêter là pour aujourd'hui. Je garde ce que tu as commencé à construire : tu pourras reprendre un autre dilemme quand tu voudras. À bientôt !"
  if (fin === 'garde_fou') return "On a beaucoup échangé : arrêtons-nous ici. Je prépare la trace de ce que tu as construit, avec les parties qui manquent encore."
  const proposee = Object.keys(etat.dernierRecours).length > 0
  if (Object.values(etat.refus ?? {}).some(Boolean))
    return "Merci d'avoir tenu jusqu'au bout. Tu as donné une première réponse, et je t'ai fait des propositions que tu n'as pas toutes reprises : ton plan les signale comme des pistes à discuter, pas comme tes idées. Je prépare ton plan de dissertation et tes fiches."
  return `Bravo : tu as fait les trois gestes d'une dissertation. Tu as donné une première réponse, tu as trouvé ce qui la ${qualif === 'fausse' ? 'met en défaut' : 'limite'}, et tu as construit une réponse qui progresse. ${proposee ? "Sur un point je t'ai donné un coup de main : je le signale dans ton plan. " : ''}Je prépare ton plan de dissertation et tes fiches.`
}

/** Détresse (décidé) : message fixe, la séance s'arrête, pas de plan. */
export const DETRESSE = "Ce que tu écris me semble important, et c'est plus important que ce dilemme. On arrête l'exercice ici. Si tu traverses un moment difficile ou si tu penses à te faire du mal, tu peux appeler le 3114 : c'est gratuit, anonyme, et quelqu'un répond jour et nuit. En cas de danger immédiat, appelle le 15 ou le 112. Parles-en aussi à un adulte de confiance : un parent, un professeur, l'infirmière ou le CPE de ton lycée."

/** Souffrance personnelle sans signe de danger (angoisse, tristesse, conflit familial) : on accuse réception, on oriente
 *  sans dramatiser, et l'exercice continue. Écrit par le code, une fois par séance. */
export const ATTENTION = "Ce que tu dis de toi en ce moment compte, merci de l'avoir écrit. Si c'est lourd, parles-en à un adulte de confiance (l'infirmière ou le CPE de ton lycée, par exemple) ; le Fil Santé Jeunes, au 0 800 235 236, est gratuit et anonyme."

/** Secours si le modèle échoue deux fois (réponse vide, refus) : une question neutre par étape. */
export const SECOURS: Record<string, string> = {
  p1: "Dis-moi simplement : à première vue, tu pencherais plutôt pour oui ou pour non ?",
  p2_objection: "Imagine quelqu'un qui n'est pas d'accord avec toi : que te dirait-il ?",
  p2_qualification: "Avec cette objection, ta première réponse est-elle fausse, ou seulement incomplète ?",
  p3: "Qu'est-ce qui reste vrai de ta première réponse, maintenant que tu as ton objection ?",
  p3_echo: "Tu irais aussi loin que ça ?",
}

/** PROVISOIRE_JP : la ligne « ce qu'attend le correcteur ». */
export const EXIGENCE_BAC = "Le correcteur attend que tu montres un vrai problème dans le sujet, que ta réflexion avance d'une partie à l'autre (chaque partie répond à la précédente), et que ta dernière partie réponde vraiment à la question posée."
