// Regroupement des fiches par auteur dans les archives.
// Le même auteur peut avoir été écrit « Kant » dans une fiche et « Emmanuel Kant » dans une autre : une seule entrée.

const cle = (s: string) => s.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, "'").replace(/\s+/g, ' ')
/** Nom de famille : le dernier mot (« Jean-Jacques Rousseau » se range sous R). */
export const nomDeFamille = (nom: string) => nom.trim().split(/\s+/).pop() ?? nom

/**
 * Rend, pour chaque nom rencontré, le nom sous lequel ranger ses fiches.
 * Deux écritures identiques à la casse et aux accents près sont réunies.
 * Un nom de famille seul (« Kant ») rejoint le nom complet du même auteur (« Emmanuel Kant ») s'il n'y en a qu'un.
 * Deux noms complets différents qui partagent un nom de famille (« Simone Weil », « Éric Weil ») restent séparés.
 */
export function nomsCanoniques(noms: string[]): Map<string, string> {
  const parCle = new Map<string, string>() // écriture normalisée → première écriture rencontrée la plus longue
  for (const n of noms) {
    const k = cle(n); const vu = parCle.get(k)
    if (!vu || n.trim().length > vu.length) parCle.set(k, n.trim())
  }
  const complets = new Map<string, Set<string>>() // nom de famille → noms complets (plusieurs mots)
  for (const k of parCle.keys()) {
    if (!k.includes(' ')) continue
    const f = cle(nomDeFamille(k))
    complets.set(f, (complets.get(f) ?? new Set()).add(k))
  }
  const res = new Map<string, string>()
  for (const n of noms) {
    const k = cle(n)
    const seuls = !k.includes(' ') ? complets.get(k) : undefined
    res.set(n, parCle.get(seuls?.size === 1 ? [...seuls][0] : k)!)
  }
  return res
}
