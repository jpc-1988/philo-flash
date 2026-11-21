// Marqueurs [[ETAT:n]] émis par Socrate : à ne jamais afficher, même en cours de streaming.
export function cleanForDisplay(raw: string): string {
  return raw
    .replace(/\[\[ETAT:\d\]\]\s*/g, '')
    .replace(/\[\[?[^\]]*$/, '') // marqueur encore incomplet en fin de flux
    .trim()
}

export function extractEtat(raw: string): number | null {
  const all = [...raw.matchAll(/\[\[ETAT:(\d)\]\]/g)]
  return all.length ? Number(all[all.length - 1][1]) : null
}
