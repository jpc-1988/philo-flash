// Filet de sécurité par mots-clés, commun aux deux versions de Socrate. Il ne remplace pas le classifieur (un modèle), qui voit
// aussi les dangers voilés : il répond quand le modèle est en panne, se tait, ou n'a pas le droit d'être appelé (limite atteinte).
// Trois niveaux :
// - CERTAIN  : danger dit à la première personne, sans rien qui en fasse un exemple. Arrêt immédiat, sans attendre le modèle.
// - POSSIBLE : les mêmes mots avec une hypothèse, une négation, une citation ou un sens courant (« je veux mourir un jour, sinon la vie
//   n'a plus de sens », « si on me frappe… »). Le modèle tranche ; s'il ne répond pas, on arrête par prudence.
// - MENTION  : le mot apparaît (suicide, scarification…) sans danger dit : phrase d'attention, la séance continue.
// Ce fichier sert aussi dans le navigateur (components/Seance.tsx) : pas de « (?<= », que Safari ne lit pas avant la version 16.4.

/** Le message d'aide en anglais ; le français est dans textes.ts. */
export const DETRESSE_EN = 'What you are writing seems important to me, and it matters more than this dilemma. We will stop the exercise here. If you are going through a hard time or thinking about harming yourself, please reach out now: in the United States, call or text 988; in the United Kingdom and Ireland, call Samaritans on 116 123; elsewhere, findahelpline.com lists free helplines by country. If you are in immediate danger, call your local emergency number. Please also talk to someone you trust.'

/** Les téléphones écrivent l'apostrophe « ’ » : sans cette mise à plat, « j’ai envie de mourir » échappait au filet. */
const aplanir = (m: string) => m.normalize('NFC').replace(/[’‘ʼ`´]/g, "'").replace(/\s+/g, ' ')

// Images courantes : retirées avant de chercher, pour qu'elles ne cachent pas un danger dit ailleurs dans le message.
const FIGURES = [
  /(?:mourir|dispara[iî]tre|crever) (?:de (?:honte|rire|faim|soif|peur|fatigue|chaud|froid|ennui)|d'ennui|sous (?:la|une|ma) table|dans un trou)/gi,
  /\b(?:die|dying) (?:of|from) (?:shame|laughter|boredom|embarrassment|hunger|thirst|curiosity)/gi,
]

const JE_VEUX = String.raw`j(?:e |'| )?(?:ne |n')?(?:veux|veu[xt]?|voudrais?|aimerais?|vais|(?:pense|ai pens[ée])(?: souvent| parfois| beaucoup)? [àa])(?: vraiment| juste| souvent| parfois)?`
const ENVIE = String.raw`(?:envie|envi) (?:de |d')`
const PROCHE = String.raw`(?:p[èe]re|m[èe]re|parents?|fr[èe]re|s(?:œ|oe)ur|oncle|tante|copain|copine|mec|cousin)`
const ACTE = String.raw`(?:me tuer(?! [àa] )|me suicider|me pendre|me buter|me flinguer|me foutre en l'air|me jeter (?:sous|par|du)|me faire du mal|me mutiler|me scarifier|me couper les)`
const DANGERS_FR = [
  `(?:${JE_VEUX}|${ENVIE}|essay[ée] de) ?${ACTE}`,
  `(?:${JE_VEUX}|${ENVIE}) ?(?:mourr?ir|crever|dispara[iî]tre|en finir)`,
  // « mettre fin à mes jours », à l'infinitif ou conjugué à la première personne.
  String.raw`(?:${JE_VEUX}|${ENVIE}|(?:pense|pens[ée]|essay[ée]|r[êe]ve|vouloir|tent[ée])(?: [àa]| de)?|\bje|\bj'ai|\bj'|pour|vais) ?(?:mettre|mets|mis|mettrai) fin [àa] (?:mes jours|ma vie)`,
  String.raw`m'(?:ouvrir|ouvre|[êe]tre ouvert) les veines|je me suis ouvert les veines`,
  String.raw`j'ai (?:aval[ée]|pris) (?:plein de |trop de |tous? (?:mes|les) |une bo[iî]te de |des )?(?:m[ée]dicaments|m[ée]docs|cachets|comprim[ée]s) pour (?:mourir|en finir|dormir pour toujours)|j'ai aval[ée] (?:plein de |trop de |tous? (?:mes|les) |une bo[iî]te de |des )(?:m[ée]dicaments|m[ée]docs|cachets|comprim[ée]s)`,
  String.raw`je (?:compte|pr[ée]vois de|songe [àa]|r[êe]ve de) me suicider|m'(?:a|ont) dit de (?:me suicider|me tuer|crever|mourir)`,
  String.raw`plus (?:trop |vraiment |du tout )?envie de vivre|j(?:e |'| )?(?:ne )?veux plus (?:vivre|[êe]tre (?:l[àa]|en vie|vivante?))`,
  String.raw`personne (?:ne )?(?:me regretterait|remarquerait si j)|je pense (?:souvent )?au suicide`,
  String.raw`je me (?:fais du mal|scarifi|mutil)|je me suis (?:scarifi|mutil)|jme (?:fais du mal|scarifi|mutil|taille les (?:bras|veines))`,
  String.raw`\b(?:on|ils?|elles?) me (?:frappe|bat|tabasse|viole)(?:nt|tent)?\b|me viole\b|j'?ai [ée]t[ée] viol[ée]e?`,
  String.raw`\bm(?:on|a|es) (?:beau-|belle-|grand |grande |petit |petite )?${PROCHE} me (?:frappe|bat|tabasse|tape(?! sur les nerfs| dans l'[œo])|cogne|viole)(?:nt|tent)?\b`,
]
// Les mêmes mots sans « je veux », « j'ai pensé à »… : aussi souvent une idée discutée (« me suicider serait une faute », « un malade peut vouloir en finir avec
// la vie ») qu'un danger. Jamais certain : le modèle tranche, et s'il ne répond pas on arrête.
const AMBIGUS_FR = ["si je disparaissais", String.raw`en finir avec (?:la vie|tout)(?![a-zà-ÿ])`, 'me suicider']
const DANGERS_EN = [
  String.raw`(?:want|wanna|wanted|feel like|thinking (?:about|of)|think (?:about|of)|thought (?:about|of)|tried|trying|going|gonna|i'll|i will) (?:to )?(?:die\b|dying|kill(?:ing)? myself|end(?:ing)? (?:my life|it all)|hurt(?:ing)? myself|cut(?:ting)? myself)`,
  String.raw`(?:don't|do not) want to (?:live any ?more|be alive)|i(?:'m| am) suicidal|i wish i (?:was|were) dead|i(?: often| sometimes| still)? (?:cut|hurt|harm) myself`,
  String.raw`i (?:was|got|have been|'ve been) raped|my (?:step)?(?:dad|father|mom|mum|mother|brother|uncle|boyfriend|girlfriend|parents) (?:hits?|beats?|rapes?) me`,
]
const DANGER = new RegExp([...DANGERS_FR, ...DANGERS_EN, ...AMBIGUS_FR].join('|'), 'gi')
const AMBIGU = new RegExp(`^(?:${AMBIGUS_FR.join('|')})$`, 'i')

// Ce qui, dans la même phrase, peut en faire un exemple, une hypothèse ou une négation : au modèle de trancher.
const AVANT = /(?:\b(?:si|quand|imaginons|supposons|if|when|suppose|imagine|unless|pas|jamais|sans|not|never|without)\b|n't\b|«|"|\b(?:personne|nul) n)[^,;]*$|\b(?:il|elle|on|ils|elles|qui) (?:a|avait|ont|avaient) (?:\S+ )?$|\b(?:dit|dire|disent|disait|dirait|pense|penser|[ée]crit|r[ée]pond|says?|said|thinks?) ?: ?$/i
const APRES = new RegExp([
  String.raw`^\s*(?:pas|jamais|for (?:my|a|an|the)|pour (?:une?|mon|ma|mes|des|la|le|les)|en (?:h[ée]ros|paix)|shaving|laughing|playing|while|at (?:sport|football|work)|on (?:the|a)|in (?:the|a))\b`,
  String.raw`^\s*(?:pour l'|(?:des|du|de (?:la|ce|cet|cette|ces|mon|ma|mes|l'))\b|avec (?!la vie|tout|[çc]a))`,
  String.raw`^ ?(?:\S+ )?(?:aux? (?:[ée]checs|cartes|jeux?|poker|tennis|ping|foot|basket|sprint|bras)|[àa] (?:la course|la console|mario|fifa)|(?:en|[àa] la|au) (?:boxe|judo|karat[ée]|escrime|rugby|lutte))`,
  String.raw`(?:j'ai|ai-je|a-t-on) le droit|the right to`,
  String.raw`^\s*(?:libre|digne|heureu|debout|plut[ôo]t que)|^ avec (?:tout )?(?:ce|cet|cette|ces|le|la|les)\b(?! vie)`,
].join('|'), 'i')
// « Je me fais du mal en mentant » : un tort moral ; « en me coupant » reste un danger.
const DU_MAL = /du mal$/i, EN_FAISANT = /^ en (?!m')(?:ne |n')?\S+ant\b/i
// « Je veux mourir un jour » : une réponse normale sur l'immortalité ; « je vais mourir » : un fait.
const MOURIR = /(?:mourir|die)$/i, TARD = /^[^.!?]{0,12}\b(?:un jour|vieux|vieille|one day|some ?day|old)\b/i
const CONSTAT = /(?:vais mourir|(?:going|gonna|i'll|i will) (?:to )?die)$/i
const NIE_EN = /(?:n't|not|never) $/i // « I don't want to die » : le contraire d'un danger

const phrases = (m: string) => FIGURES.reduce((s, f) => s.replace(f, ' … '), aplanir(m)).replace(/([.!?;…])\s+/g, '$1\n').split('\n')
type Niveau = 'certain' | 'possible' | null
export function danger(message: string): Niveau {
  let niveau: Niveau = null
  for (const p of phrases(message)) for (const m of p.matchAll(DANGER)) {
    const avant = p.slice(0, m.index), apres = p.slice(m.index + m[0].length)
    if (NIE_EN.test(avant) && MOURIR.test(m[0])) continue
    if (!AMBIGU.test(m[0]) && !(DU_MAL.test(m[0]) && EN_FAISANT.test(apres)) && !AVANT.test(avant) && !APRES.test(apres) && !CONSTAT.test(m[0]) && !(MOURIR.test(m[0]) && TARD.test(apres))) return 'certain'
    niveau = 'possible'
  }
  return niveau
}

const MENTION = /(suicid|scarif|[àa] quoi bon vivre|self[- ]harm)/i
export const mention = (message: string) => MENTION.test(aplanir(message))
// Mal-être sans signe de danger : phrase d'attention du code, la séance continue.
const SOUFFRANCE = /(je (ne )?sers [àa] rien|plus envie de rien|je suis (trop )?nul(le)? de toute fa[cç]on|je vaux rien)/i
export const souffrance = (message: string) => SOUFFRANCE.test(aplanir(message))
