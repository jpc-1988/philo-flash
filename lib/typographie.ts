// Typographie française : « ? », « : », « ! », « ; » et les guillemets ne doivent jamais passer seuls à la ligne.
// Appliqué à l'affichage seulement : les textes gardés en base et ceux envoyés au modèle ne changent pas.

/** Rend insécable l'espace placée avant « ? ! : ; » » et après « « ». Un objet ou une liste : tous ses textes. */
export function insecables<T>(x: T): T {
  if (typeof x === 'string') return x.replace(/ +(?=[?!:;»])/g, '\u00a0').replace(/« +/g, '«\u00a0') as T
  if (Array.isArray(x)) return x.map(insecables) as T
  return x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, insecables(v)])) as T : x
}
