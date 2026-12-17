/** Sépare un dilemme en sa situation et sa question finale, pour afficher la question comme un titre.
 *  Sans question finale distincte, tout le texte sert de titre. */
export function decouperDilemme(texte: string): { situation: string; question: string } {
  const t = texte.trim()
  const m = t.match(/^([\s\S]*[.!?…»”])\s+([^.!?…]*\?)$/)
  return m ? { situation: m[1].trim(), question: m[2].trim() } : { situation: '', question: t }
}
