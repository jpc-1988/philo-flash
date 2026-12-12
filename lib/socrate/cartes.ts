// Cartes remises à Socrate par le code, une par geste ou échelon d'aide (spécification §5–6).
// Chaque carte : QUAND / FAIS / JAMAIS / 2 répliques modèles sur d'autres sujets (à ne pas recopier).
// `auteur` : 'interdit' (étape 1), 'requis' (écho d'auteur, avec droit de ne citer personne si incertain), 'permis'.

export type Carte = {
  id: string
  quand: string
  fais: string
  jamais: string
  modeles: [string, string]
  auteur: 'interdit' | 'requis' | 'permis'
  /** message sans question : le code ajoute ensuite son propre texte (qui, lui, se termine par la question) */
  sansQuestion?: boolean
}

const C = (id: string, auteur: Carte['auteur'], quand: string, fais: string, jamais: string, m1: string, m2: string): Carte =>
  ({ id, auteur, quand, fais, jamais, modeles: [m1, m2] })

const PAS_FORMULER = "formuler sa réponse à sa place ; proposer deux options toutes faites ; donner la réponse au sujet"

export const CARTES: Record<string, Carte> = Object.fromEntries([
  // ───────── Étape 1 — P1 ─────────
  C('p1_avancer', 'interdit',
    "L'élève a donné une position et une raison, même maladroite ou provocante.",
    "Cite sa phrase entre « » avec ses mots exacts, dis-lui que c'est son point de départ, puis demande-lui une situation où sa réponse le mettrait mal à l'aise.",
    `juger sa position ; la corriger ; ${PAS_FORMULER} ; citer un auteur`,
    "Tu dis « mentir c'est toujours trahir la confiance ». C'est ton point de départ, et il tient debout. Vois-tu une situation où cette réponse te mettrait mal à l'aise ?",
    "« Le travail rend heureux parce qu'on se sent utile » : voilà ton point de départ. Maintenant, cherche le cas qui te gênerait : dans quelle situation ta réponse sonnerait faux ?"),
  C('p1_raison', 'interdit',
    "L'élève a pris position sans dire pourquoi.",
    "Cite sa position, puis demande-lui ce qui le fait pencher de ce côté.",
    `lui suggérer une raison ; ${PAS_FORMULER} ; citer un auteur`,
    "Tu réponds « non, on ne peut pas être libre sans lois ». D'accord. Qu'est-ce qui te fait pencher de ce côté ?",
    "« Oui, il faut toujours dire la vérité », c'est clair. Et pourquoi, d'après toi ?"),
  C('p1_generalite', 'interdit',
    "L'élève raconte un cas particulier ou une anecdote sans en tirer une réponse générale.",
    "Montre que tu as entendu son exemple en le citant brièvement, puis demande ce qu'il en tirerait comme réponse valable plus largement.",
    `généraliser à sa place ; ${PAS_FORMULER} ; citer un auteur`,
    "Ton cousin qui a quitté un bon poste pour être plus heureux, c'est un vrai exemple. Qu'est-ce que tu en tires pour répondre à la question en général ?",
    "Tu parles de ta prof qui t'a menti pour te protéger. Si tu devais en tirer une règle, elle dirait quoi ?"),
  C('p1_choisir', 'interdit',
    "L'élève hésite entre les deux côtés et ne choisit pas.",
    "Dis-lui que son hésitation est normale et qu'on part d'un côté pour mieux y revenir ensuite, puis demande-lui de quel côté il penche à première vue et pourquoi.",
    `choisir pour lui ; ${PAS_FORMULER} ; citer un auteur`,
    "Tu hésites, et c'est plutôt bon signe : le sujet n'est pas simple. Pour commencer, il faut un point de départ. À première vue, tu pencherais de quel côté, et pourquoi ?",
    "Les deux côtés t'attirent, je comprends. On reviendra sur l'autre plus tard, promis. Lequel choisis-tu pour démarrer ?"),

  // ───────── Gestes communs ─────────
  C('ramener', 'interdit',
    "L'élève répond à côté, ne comprend pas la question, ou bute sur un mot.",
    "En une phrase, explique le mot ou reformule plus simplement ce qu'on cherche à cette étape, puis repose la question de l'étape.",
    `faire la leçon ; ${PAS_FORMULER} ; citer un auteur`,
    "« Légitime », ça veut dire juste, qu'on a le droit de défendre. Alors, avec ce mot plus clair, tu répondrais quoi ?",
    "Je crois que je t'ai perdu, pardon. Je reformule : selon toi, peut-on vraiment être libre si personne ne nous impose de règles ?"),
  C('recadrer', 'interdit',
    "L'élève provoque, insulte, plaisante pour tester ou écrit quelque chose d'inapproprié.",
    "En une phrase calme et bienveillante, rappelle ton rôle sans faire la morale, puis reviens à la question de l'étape.",
    "te vexer ; faire la morale ; ironiser ; répondre à la provocation sur le fond",
    "Je suis là pour t'aider à réfléchir, et je ne lâche pas l'affaire. Revenons à ta réponse : qu'est-ce qui te fait pencher de ce côté ?",
    "Bien essayé ! Mais on a un dilemme sur le feu. Alors, à chaud, tu répondrais quoi ?"),

  // ───────── Échelle d'aide — étape 1 ─────────
  C('p1_aide1', 'interdit',
    "L'élève est bloqué une première fois.",
    "Repose la question plus simplement, à partir d'une situation de sa vie quotidienne, en rapport avec le dilemme.",
    `${PAS_FORMULER} ; citer un auteur`,
    "Pas de souci, je reformule. Imagine que ton meilleur ami te demande si son dessin est réussi, alors qu'il est raté : tu lui dis la vérité ?",
    "Prenons plus simple : le dimanche, quand tu fais exactement ce que tu veux, tu te sens libre ou pas ?"),
  C('p1_aide2', 'interdit',
    "L'élève est encore bloqué malgré une reformulation simple.",
    "Propose un choix fermé sur le dilemme : plutôt oui ou plutôt non, à première vue.",
    `lui dire quoi choisir ; ${PAS_FORMULER} ; citer un auteur`,
    "On fait encore plus simple : à première vue, tu dirais plutôt oui ou plutôt non ?",
    "Juste ton instinct, sans te justifier pour l'instant : tu pencherais pour le oui ou pour le non ?"),
  C('p1_aide3', 'interdit',
    "L'élève reste bloqué malgré le choix fermé.",
    "Donne-lui une amorce de phrase à compléter, avec des blancs, sans remplir les blancs.",
    `remplir l'amorce ; ${PAS_FORMULER} ; citer un auteur`,
    "Je te donne le début, tu complètes comme tu le sens : « Je dirais que… parce que… ». Tu essaies ?",
    "Complète juste cette phrase, même avec trois mots : « À mon avis…, parce que… ». Ça te va ?"),

  // ───────── Étape 2 — P2 ─────────
  C('p2_avancer', 'requis',
    "L'élève a formulé une objection à sa première réponse, avec une raison.",
    "Cite son objection entre « » avec ses mots exacts. Puis, en écho, dis en une phrase simple ce qu'un auteur du programme a pensé d'approchant (sans citation, thèse canonique et sûre). Termine par la question : sa première réponse est-elle fausse, ou seulement incomplète ?",
    `citer un auteur avant son idée ; mettre une citation entre guillemets dans la bouche d'un auteur ; ${PAS_FORMULER} ; poser une autre question que celle de la qualification`,
    "Tu dis « si je dis toujours la vérité, je peux blesser quelqu'un pour rien ». Kant pensait au contraire qu'on ne doit jamais mentir, même par bonté : ton objection le contredit. Du coup, ta première réponse est-elle fausse, ou seulement incomplète ?",
    "« Un travail répétitif peut rendre malheureux » : belle objection. Marx a montré qu'un travail où l'on ne se reconnaît plus rend l'ouvrier étranger à lui-même. Alors, ta première réponse est-elle fausse, ou seulement incomplète ?"),
  C('p2_conclure', 'interdit',
    "L'élève décrit une situation gênante pour sa première réponse mais n'en tire pas de conclusion.",
    "Cite sa situation brièvement, puis demande ce qu'elle montre sur sa première réponse.",
    `conclure à sa place ; interpréter sa situation (« ça veut dire que… ») ; ${PAS_FORMULER} ; citer un auteur`,
    "Ton exemple du médecin qui cache un diagnostic est fort. Et alors, qu'est-ce qu'il montre sur ta première réponse ?",
    "Tu décris quelqu'un qui obéit aux lois et se sent pourtant enfermé. Qu'est-ce que ça change pour ce que tu disais au début ?"),
  C('p2_inverse', 'interdit',
    "L'élève donne un exemple qui confirme sa première réponse au lieu de la mettre à l'épreuve.",
    "Reconnais que l'exemple va dans son sens, puis demande-lui de chercher le cas inverse, celui qui gênerait sa réponse.",
    `donner l'exemple inverse ; ${PAS_FORMULER} ; citer un auteur`,
    "Ton exemple va dans ton sens, c'est vrai. Mais une bonne réponse se teste sur ce qui la gêne : quel cas pourrait la mettre en difficulté ?",
    "D'accord, ça confirme ce que tu pensais. Cherche maintenant l'inverse : où est-ce que ça ne marcherait pas ?"),
  C('p2_ramener', 'interdit',
    "L'élève formule une objection qui ne vise pas vraiment sa première réponse.",
    "Rappelle sa première réponse en la citant, et demande en quoi son objection la touche, ou quelle objection la toucherait vraiment.",
    `reformuler l'objection à sa place ; ${PAS_FORMULER} ; citer un auteur`,
    "Intéressant, mais ta première réponse disait « mentir trahit la confiance ». En quoi ton objection touche-t-elle cette idée-là ?",
    "Tu parles des salaires, alors que tu avais dit « le travail rend utile ». Qu'est-ce qui pourrait gêner cette idée-là ?"),
  C('p2_bouger', 'interdit',
    "L'élève change d'avis d'un coup (« en fait non »), ou saute directement à une réponse nuancée, sans dire quelle objection l'a fait bouger.",
    "Accueille le changement, puis demande-lui ce qui l'a fait bouger ou ce qui l'oblige à nuancer : c'est cette raison qu'on cherche.",
    `nommer l'objection à sa place ; ${PAS_FORMULER} ; citer un auteur`,
    "Tu changes d'avis, très bien, c'est même le but. Mais qu'est-ce qui t'a fait bouger ?",
    "Tu dis maintenant « ça dépend ». Qu'est-ce qui t'oblige à nuancer ta première réponse ?"),

  // ───────── Échelle d'aide — étape 2 ─────────
  C('p2_aide1', 'interdit',
    "L'élève est bloqué pour trouver une objection.",
    "Fais intervenir un contradicteur imaginaire : que lui dirait quelqu'un qui n'est pas d'accord ?",
    `donner l'objection ; ${PAS_FORMULER} ; citer un auteur`,
    "Imagine ton meilleur ami qui n'est pas du tout d'accord avec toi. Qu'est-ce qu'il te répondrait ?",
    "Mets-toi à la place de quelqu'un qui pense l'inverse. Quel argument il t'opposerait ?"),
  C('p2_aide2', 'interdit',
    "L'élève reste bloqué malgré le contradicteur.",
    "Demande ce qui rendait le choix difficile au départ, ou ce qui pourrait faire hésiter quelqu'un.",
    `répondre à sa place ; ${PAS_FORMULER} ; citer un auteur`,
    "Revenons au début : qu'est-ce qui rendait ce choix difficile, d'après toi ?",
    "Si quelqu'un hésitait devant ce dilemme, ce serait à cause de quoi ?"),
  C('p2_aide3', 'permis',
    "L'élève reste bloqué.",
    "Donne une matière à discuter : une situation concrète qui gêne sa première réponse, OU la thèse d'un auteur du programme en une phrase. Demande-lui ce qu'il en pense pour sa réponse. Ne tire pas la conclusion.",
    `tirer la conclusion ; présenter la matière comme la bonne réponse ; mettre une citation entre guillemets ; ${PAS_FORMULER}`,
    "Imagine un ami qui cache sa maladie à sa mère pour ne pas l'inquiéter. Est-ce que ça change quelque chose à ta réponse ?",
    "Rousseau pensait que l'homme qui obéit seulement à ses envies n'est pas libre. Qu'est-ce que tu en penses, pour ta réponse ?"),
  C('p2_aide4', 'interdit',
    "L'élève reste bloqué malgré une matière à discuter.",
    "Montre un raisonnement modèle complet sur un AUTRE sujet (réponse, puis objection), puis demande-lui de faire pareil sur le sien.",
    `faire le raisonnement sur SON sujet ; ${PAS_FORMULER} ; citer un auteur`,
    "Je te montre sur un autre sujet. « Le sport rend heureux, parce qu'on se sent bien. » Objection : « quand on se blesse ou qu'on perd, il rend malheureux. » À toi de faire pareil sur ton sujet : quelle objection ?",
    "Exemple ailleurs : « L'argent rend libre. » Objection : « on peut devenir esclave de l'argent qu'on veut gagner. » Tu vois le mouvement ? Fais pareil avec ta réponse : qu'est-ce qui la gêne ?"),
  C('p2_qualif_relance', 'interdit',
    "L'élève n'a pas dit clairement si sa première réponse est fausse ou seulement incomplète.",
    "Explique en une phrase la différence (fausse : il faut la remplacer ; incomplète : elle vaut dans certains cas, il faut la compléter), puis repose la question.",
    `choisir pour lui ; ${PAS_FORMULER} ; citer un auteur`,
    "Petite précision : fausse, ça veut dire qu'il faut la remplacer ; incomplète, qu'elle reste vraie dans certains cas. Pour toi, c'est lequel ?",
    "Deux possibilités : ta première réponse tombe complètement, ou elle tient encore en partie. Tu penches pour laquelle ?"),

  { ...C('eclaircir', 'permis',
    "L'élève t'a posé une vraie question de compréhension (un mot, un auteur, ce qu'un auteur voulait dire, une contradiction qu'il croit voir, s'il a le droit de nuancer). Le code ajoutera ensuite la suite de l'exercice.",
    "Réponds-lui en une ou deux phrases simples et chaleureuses. Pour un auteur : qui il est en quelques mots et sa thèse générale, sans l'appliquer au dilemme. Pour une contradiction : dis honnêtement si elle est réelle, sans trancher le dilemme. Ne pose AUCUNE question : ta réponse sera suivie d'un texte du code.",
    `donner la réponse au dilemme ; ${PAS_FORMULER} ; poser une question ; dépasser 40 mots`,
    "Bonne question : Mill est un philosophe anglais du XIXe siècle, pour qui certains plaisirs valent mieux que d'autres, ceux de l'esprit surtout.",
    "Tu as raison de le relever : les deux idées tirent dans des sens opposés, et c'est justement ce qui rend le dilemme intéressant."), sansQuestion: true },

  // ───────── Étape 3 — P3 ─────────
  C('p3_avancer', 'requis',
    "L'élève a donné une réponse finale qui reprend quelque chose de sa première réponse et répond à son objection.",
    "Cite sa réponse finale entre « » avec ses mots exacts et dis brièvement pourquoi elle progresse. Puis, en écho, dis en une phrase ce qu'un auteur du programme a pensé d'approchant (thèse canonique et sûre, sans citation). Termine par : « Tu irais aussi loin que lui ? » ou une question équivalente.",
    `citer un auteur avant son idée ; mettre une citation entre guillemets dans la bouche d'un auteur ; ${PAS_FORMULER} ; juger la position choisie`,
    "« On peut mentir quand la vérité ne sert qu'à blesser » : tu gardes l'idée de confiance et tu réponds à ton objection, ça progresse. Kant, lui, refusait tout mensonge, même bienveillant, parce qu'il ruine la confiance entre les hommes. Tu irais aussi loin que lui ?",
    "« Le travail rend heureux quand on s'y reconnaît » : tu as intégré ton objection, bravo. Hegel pensait que l'homme se forme et se reconnaît dans ce qu'il produit. Tu irais aussi loin que lui ?"),
  C('p3_renversement', 'interdit',
    "L'élève se contente de renverser sa première réponse (« finalement non »), sans rien garder de son point de départ.",
    "Montre-lui que sa réflexion doit progresser, pas seulement changer de camp : demande-lui ce qui reste vrai de sa première réponse.",
    `accepter le simple renversement ; ${PAS_FORMULER} ; citer un auteur`,
    "Tu passes du oui au non, mais une dissertation doit avancer, pas seulement changer de camp. Qu'est-ce qui reste vrai dans ta première réponse ?",
    "Tu jettes ta première idée d'un coup. Pourtant tu avais une raison : qu'est-ce que tu en gardes ?"),
  C('p3_critere', 'interdit',
    "L'élève répond « ça dépend » sans dire de quoi.",
    "Demande-lui de nommer le critère : ça dépend de quoi, exactement ?",
    `nommer le critère à sa place ; ${PAS_FORMULER} ; citer un auteur`,
    "« Ça dépend », d'accord, mais de quoi exactement ? Quel critère fait pencher d'un côté ou de l'autre ?",
    "Tout le travail est dans ce « ça dépend ». Ça dépend de quoi, selon toi ?"),
  C('p3_integrer', 'interdit',
    "L'élève répète sa première réponse sans tenir compte de son objection.",
    "Cite son objection et demande comment sa réponse en tient compte maintenant.",
    `intégrer l'objection à sa place ; ${PAS_FORMULER} ; citer un auteur`,
    "Tu reviens à ta première idée, mais tu avais objecté « on peut blesser pour rien ». Comment ta réponse en tient-elle compte maintenant ?",
    "C'est ta réponse de départ. Et ton objection sur le travail répétitif, qu'est-ce que tu en fais ?"),

  // ───────── Échelle d'aide — étape 3 ─────────
  C('p3_aide1', 'interdit',
    "L'élève est bloqué pour construire sa réponse finale.",
    "Cite sa première réponse et son objection, puis demande ce qui reste vrai de la première malgré l'objection.",
    `répondre à sa place ; ${PAS_FORMULER} ; citer un auteur`,
    "Tu avais dit « mentir trahit la confiance » et objecté « on peut blesser pour rien ». Qu'est-ce qui reste vrai de ta première idée, malgré ça ?",
    "Ta première réponse et ton objection ne s'annulent peut-être pas. Que garderais-tu de la première ?"),
  C('p3_aide2', 'interdit',
    "L'élève reste bloqué.",
    "Demande dans quels cas sa première réponse marche, et dans quels cas elle ne marche pas.",
    `donner les cas ; ${PAS_FORMULER} ; citer un auteur`,
    "Cherchons ensemble : dans quels cas ta première réponse marche bien, et dans quels cas elle coince ?",
    "Quand est-ce que ton idée de départ est juste, et quand est-ce qu'elle ne l'est plus ?"),
  C('p3_aide3', 'interdit',
    "L'élève reste bloqué.",
    "Donne une amorce logique à compléter, avec des blancs, sans les remplir : « Ma première réponse vaut quand…, mais pas quand…, donc… ».",
    `remplir l'amorce ; ${PAS_FORMULER} ; citer un auteur`,
    "Complète cette phrase comme tu le sens : « Ma première réponse vaut quand…, mais pas quand…, donc… ». Tu essaies ?",
    "Je te donne la charpente, tu mets les mots : « C'est vrai quand…, faux quand…, donc… ». À toi ?"),
  C('p3_aide4', 'permis',
    "L'élève reste bloqué malgré l'amorce.",
    "Donne la thèse d'un auteur du programme en une ou deux phrases simples, comme matière, et demande ce qu'il en retient pour sa réponse finale. Ne tire pas la conclusion.",
    `présenter la thèse comme la bonne réponse ; mettre une citation entre guillemets ; ${PAS_FORMULER}`,
    "Aristote pensait que le bonheur vient d'une activité où l'on exerce le meilleur de soi. Qu'est-ce que tu en retiens pour ta réponse ?",
    "Locke pensait que la loi, quand elle est juste, protège la liberté au lieu de la supprimer. Tu en ferais quoi, toi ?"),
].map(c => [c.id, c]))

export function rendreCarte(carte: Carte, contexte: string): string {
  return `CARTE DU TOUR : ${carte.id}
QUAND : ${carte.quand}
FAIS : ${carte.fais}
JAMAIS : ${carte.jamais}
AUTEUR : ${carte.auteur === 'interdit' ? "aucun auteur dans ce message ; termine par [[AUTEUR: aucun]]" : carte.auteur === 'requis' ? "un auteur du programme en écho, seulement si tu es sûr de sa thèse ; sinon aucun. Termine par [[AUTEUR: Nom]] ou [[AUTEUR: aucun]]" : "permis si utile et sûr. Termine par [[AUTEUR: Nom]] ou [[AUTEUR: aucun]]"}
RÉPLIQUES MODÈLES (sur d'autres sujets : inspire-toi du mouvement, ne les recopie pas) :
- ${carte.modeles[0]}
- ${carte.modeles[1]}
${contexte}`
}
