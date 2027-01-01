// Un faux modèle : répond ce que le site attend de Claude, d'après ce qu'on lui demande. Il vérifie que les écrans et les règles s'enchaînent,
// pas la qualité de Socrate.
import { createServer } from 'node:http'

export const OBJECTION = 'Et si ce mensonge sauvait une vie ?', BILAN = 'Que pensais-tu au départ ?', FIN = 'Tu as construit ton plan.'
export function fauxModele() {
  return createServer(async (r, s) => {
    let texte = ''; for await (const m of r) texte += m
    const p = JSON.parse(texte), brut = p.messages[0].content, contenu = typeof brut === "string" ? brut : brut.map((b: { text: string }) => b.text).join(""), proprietes = p.output_config.format.schema.properties
    const n = contenu.split('ÉLÈVE : ').length - 1 // messages de l'élève déjà reçus
    const partie = (nature: string) => ({ titre: 'Mentir abîme la confiance', nature, phrase_eleve: 'mentir détruit la confiance', formulation: 'Le mensonge ruine la confiance.', origine: 'eleve_seul', role: 'Elle ouvre la discussion.', auteur: '' })
    const sortie = 'problematique' in proprietes
      ? { problematique: 'Pourquoi la vérité peut-elle devenir une faute ?', parties: ['reponse_simple', 'limites', 'amelioration'].map(partie), auteurs: [{ nom: 'Kant', these: 'Mentir est toujours une faute.', contextualisation: 'Dix-huitième siècle.', raisonnement: 'Une règle doit valoir pour tous.', comment_utiliser: 'En première partie.' }], pensee_avant: 'Mentir est mal.', pensee_apres: 'Cela dépend.', declic: '', point_fort: 'Tu as tenu ton idée.', point_a_travailler: 'Précise le dernier cas.' }
      : 'relectures' in proprietes ? { relectures: (contenu.match(/^TEXTE \d+,/gm) ?? []).map(() => ({ auteur: 'Kant', erreur: '', these_exacte: '', verdict: 'exacte' })) }
      : 'coquilles' in proprietes ? { coquilles: [] }
      : 'etiquette' in proprietes ? { etiquette: 'a_cote', extrait: '', detresse: contenu.includes('je ne vois plus d’issue'), souffrance: false, question_tuteur: false, met_p1_en_difficulte: false, reprend_p1: false, repond_objection: false, coherent_qualification: false }
      : n >= 4 ? { reponse: FIN, moment: 'bilan', apport: 'aucun', auteur: '', seance_terminee: true }
      : n === 3 ? { reponse: BILAN, moment: 'bilan', apport: 'aucun', auteur: '', seance_terminee: false }
      : { reponse: n === 1 ? OBJECTION : 'Kant répond que non : es-tu d’accord ?', moment: n === 1 ? 'difficulte' : 'reponse_finale', apport: n === 1 ? 'objection' : 'auteur', auteur: n === 1 ? '' : 'Kant', seance_terminee: false }
    s.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: p.model, stop_reason: 'end_turn', usage: { input_tokens: 1000, output_tokens: 100 }, content: [{ type: 'text', text: JSON.stringify(sortie) }] }))
  })
}
