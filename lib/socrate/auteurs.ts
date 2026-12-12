// Auteurs du programme de philosophie de terminale (arrêté du 17 juillet 2019, BO spécial n° 8 du 25 juillet 2019).
// Relevé sur une transcription publique du programme : à confirmer sur le BO (voir docs/specification-socrate-v3.md §11).
// `noms` : formes acceptées dans le texte de Socrate (la première est la forme canonique affichée).

export type Auteur = { canon: string; noms: string[]; periode: 'antiquite' | 'moderne' | 'contemporaine' }

const A = (periode: Auteur['periode'], canon: string, ...autres: string[]): Auteur => ({ canon, noms: [canon, ...autres], periode })

export const AUTEURS_PROGRAMME: Auteur[] = [
  A('antiquite', 'Les présocratiques', 'présocratiques', 'Héraclite', 'Parménide'),
  A('antiquite', 'Platon'), A('antiquite', 'Aristote'), A('antiquite', 'Zhuangzi', 'Tchouang-tseu'),
  A('antiquite', 'Épicure', 'Epicure'), A('antiquite', 'Cicéron', 'Ciceron'), A('antiquite', 'Lucrèce', 'Lucrece'),
  A('antiquite', 'Sénèque', 'Seneque'), A('antiquite', 'Épictète', 'Epictete'), A('antiquite', 'Marc Aurèle', 'Marc-Aurèle', 'Marc Aurele'),
  A('antiquite', 'Nāgārjuna', 'Nagarjuna'), A('antiquite', 'Sextus Empiricus'), A('antiquite', 'Plotin'),
  A('antiquite', 'Augustin', 'saint Augustin'), A('antiquite', 'Avicenne'), A('antiquite', 'Anselme', 'saint Anselme'),
  A('antiquite', 'Averroès', 'Averroes'), A('antiquite', 'Maïmonide', 'Maimonide'), A('antiquite', "Thomas d'Aquin", 'saint Thomas'),
  A('antiquite', "Guillaume d'Occam", "Guillaume d'Ockham", 'Occam', 'Ockham'),
  A('moderne', 'Machiavel'), A('moderne', 'Montaigne'), A('moderne', 'Bacon', 'Francis Bacon'), A('moderne', 'Hobbes'),
  A('moderne', 'Descartes'), A('moderne', 'Pascal'), A('moderne', 'Locke'), A('moderne', 'Spinoza'), A('moderne', 'Malebranche'),
  A('moderne', 'Leibniz'), A('moderne', 'Vico'), A('moderne', 'Berkeley'), A('moderne', 'Montesquieu'), A('moderne', 'Hume'),
  A('moderne', 'Rousseau'), A('moderne', 'Diderot'), A('moderne', 'Condillac'), A('moderne', 'Adam Smith', 'Smith'),
  A('moderne', 'Kant'), A('moderne', 'Bentham'),
  A('contemporaine', 'Hegel'), A('contemporaine', 'Schopenhauer'), A('contemporaine', 'Auguste Comte', 'Comte'),
  A('contemporaine', 'Cournot'), A('contemporaine', 'Feuerbach'), A('contemporaine', 'Tocqueville'),
  A('contemporaine', 'John Stuart Mill', 'Stuart Mill', 'Mill'), A('contemporaine', 'Kierkegaard'), A('contemporaine', 'Marx'),
  A('contemporaine', 'Engels'), A('contemporaine', 'William James'), A('contemporaine', 'Nietzsche'), A('contemporaine', 'Freud'),
  A('contemporaine', 'Durkheim'), A('contemporaine', 'Bergson'), A('contemporaine', 'Husserl'), A('contemporaine', 'Max Weber'),
  A('contemporaine', 'Alain'), A('contemporaine', 'Mauss'), A('contemporaine', 'Russell', 'Bertrand Russell'),
  A('contemporaine', 'Jaspers'), A('contemporaine', 'Bachelard'), A('contemporaine', 'Heidegger'), A('contemporaine', 'Wittgenstein'),
  A('contemporaine', 'Walter Benjamin'), A('contemporaine', 'Popper'), A('contemporaine', 'Jankélévitch', 'Jankelevitch'),
  A('contemporaine', 'Hans Jonas', 'Jonas'), A('contemporaine', 'Raymond Aron'), A('contemporaine', 'Sartre'),
  A('contemporaine', 'Hannah Arendt', 'Arendt'), A('contemporaine', 'Levinas', 'Lévinas'), A('contemporaine', 'Simone de Beauvoir', 'Beauvoir'),
  A('contemporaine', 'Lévi-Strauss', 'Levi-Strauss'), A('contemporaine', 'Merleau-Ponty'), A('contemporaine', 'Simone Weil'),
  A('contemporaine', 'Jeanne Hersch', 'Hersch'), A('contemporaine', 'Ricœur', 'Ricoeur'), A('contemporaine', 'Anscombe'),
  A('contemporaine', 'Iris Murdoch', 'Murdoch'), A('contemporaine', 'Rawls'), A('contemporaine', 'Simondon'),
  A('contemporaine', 'Foucault'), A('contemporaine', 'Putnam'),
]

// Penseurs souvent cités mais absents du programme : leur présence dans une réponse de Socrate est refusée.
export const HORS_PROGRAMME = [
  'Camus', 'Sandel', 'Peter Singer', 'Habermas', 'Deleuze', 'Derrida', 'Bourdieu', 'Žižek', 'Zizek', 'Harari', 'Confucius',
  'Bouddha', 'Lao-tseu', 'Thoreau', 'Emerson', 'Voltaire', 'La Boétie', 'Hayek', 'Nozick', 'Dworkin', 'Kuhn', 'Spencer', 'Freinet',
  'Lacan', 'Jung', 'Adorno', 'Horkheimer', 'Marcuse', 'Simone Veil', 'Gandhi', 'Martin Luther King', 'Einstein', 'Darwin',
]

export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, "'").toLowerCase()

const motEntier = (texte: string, nom: string) => {
  const t = norm(texte), n = norm(nom).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(^|[^a-z])${n}([^a-z]|$)`).test(t)
}

/** Auteurs du programme nommés dans un texte (formes canoniques). « Weil » seul est ambigu (Simone Weil / Simone Veil) : seule la forme complète compte. */
export function auteursCites(texte: string): string[] {
  return AUTEURS_PROGRAMME.filter(a => a.noms.some(n => motEntier(texte, n))).map(a => a.canon)
}

export function horsProgrammeCites(texte: string): string[] {
  return HORS_PROGRAMME.filter(n => motEntier(texte, n))
}

/** Résout un nom donné par le modèle (balise [[AUTEUR: …]]) en forme canonique, ou null s'il n'est pas au programme. */
export function resoudreAuteur(nom: string): string | null {
  const n = norm(nom.trim())
  const a = AUTEURS_PROGRAMME.find(a => a.noms.some(x => norm(x) === n || n.endsWith(' ' + norm(x))))
  return a ? a.canon : null
}

export const LISTE_POUR_PROMPT = (['antiquite', 'moderne', 'contemporaine'] as const)
  .map(p => AUTEURS_PROGRAMME.filter(a => a.periode === p).map(a => a.canon).join(', '))
  .join(' ; ')
