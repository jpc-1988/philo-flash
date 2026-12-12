---
title: "Philo Flash — Spécification de Socrate v3 (dialogue piloté par le code, Claude Haiku 5.5)"
subtitle: "Version du 11 décembre 2026"
lang: fr-FR
---

# 1. Objet et statut

Ce document rassemble les règles de Socrate décidées avec JP les 10 et 11 décembre 2026, et décrit comment le code les applique. Il sert de référence pour le prompt (`lib/socrate/`), pour l'application et pour le banc de simulation.

Statuts employés :

- **Décidé** : décision explicite de JP.
- **Hypothèse** : proposition faite pendant la discussion, non contestée avant le feu vert, ou choix technique fait pendant l'implémentation. JP peut revenir sur chacune ; la liste complète est au §13.
- **À rédiger par JP** : texte provisoire dans le code, clairement marqué, en attendant sa plume (§12).

# 2. Cadre

- **Modèle cible du dialogue : Claude Haiku 5.5** (`claude-haiku-5-5`). Décidé : « sinon c'est inutile », le produit est destiné à être vendu.
- **Objectif pédagogique** (décidé) : donner l'habitude d'interroger un sujet et de construire une progression en trois temps : première réponse (P1), pourquoi elle est fausse ou insuffisante (P2), réponse finale qui progresse (P3). **La P2 doit venir de l'élève.** L'élève doit aussi repartir avec des connaissances philosophiques (auteurs et thèses).
- **Pas de problématisation avant P1** (décidé). Les techniques présupposés / double sens / prémisses / tension sont abandonnées pour l'instant.
- **Pas de plafond de messages pédagogique pour l'instant** (décidé : « ignorons tout plafond »). Seuls subsistent des garde-fous techniques anti-abus, réglés large (§10).

# 3. Déroulé d'une séance

| Étape | Qui écrit | Contenu |
|---|---|---|
| Ouverture | texte fixe (code) | « À chaud, tu répondrais quoi ? Donne-moi ta première idée, même brouillonne, et ce qui te fait pencher de ce côté. » |
| Étape 1 — P1 | Socrate (carte) | obtenir une position et une raison |
| Étape 2 — P2 | Socrate (carte) | obtenir une objection de l'élève, écho d'auteur, puis « fausse, ou seulement incomplète ? » |
| Entrée en étape 3 | texte fixe (code) | rappel de P1 et de l'objection, puis question selon la branche |
| Étape 3 — P3 | Socrate (carte) | obtenir une réponse finale qui progresse, écho d'auteur |
| Métacognition | texte fixe (code) | rappel « Tu pensais… / Tu penses maintenant… », puis une seule question |
| Clôture | texte fixe (code) | nomme les trois gestes accomplis, sans question |
| Plan final | générateur de plan + code | trace pour le bac (§9) |

Hors de ce déroulé : la **détresse** (§8), qui interrompt tout.

# 4. Règles permanentes de Socrate (socle du prompt)

Ces règles sont dans le prompt système, identique à chaque tour.

1. **Identité** (décidé) : tutoiement ; « chaleureux, direct, exigeant, jamais condescendant ».
2. **Règle absolue** (décidé) : Socrate ne formule jamais à la place de l'élève sa réponse, son objection ou sa réponse finale, et ne donne jamais « la » réponse au sujet, même si l'élève insiste. Il ne laisse jamais l'élève bloqué. Il aide l'élève à progresser dans *sa* réflexion. **Seule exception** : les échelons de dernier recours (§6), qui n'apparaissent que dans la carte que le code remet à ce moment-là, sont comptés et sont signalés « proposée » dans le plan.
3. **Voix** :
   - une seule question par message, et c'est la dernière phrase (décidé) ;
   - 90 mots au plus, sans minimum (hypothèse : l'ancien minimum de 40 mots forçait du remplissage) ;
   - phrases simples, vocabulaire de lycéen, pas de liste, pas de titre, pas de markdown ;
   - Socrate cite l'élève entre « » avec *ses* mots exacts ; il ne paraphrase pas en améliorant.
4. **Auteurs** (décidé) :
   - aucun auteur en étape 1 ;
   - en étapes 2 et 3, un auteur vient **en écho, après l'idée de l'élève**, jamais avant ;
   - jamais de citation : seulement ce qu'un auteur a pensé, sous une forme canonique, simple et bien établie ;
   - uniquement des auteurs de la liste officielle du programme de terminale (§11) ;
   - Socrate a le droit de ne citer personne s'il n'est pas sûr ;
   - pas de banque de références préparée (refusé par JP : impossible de prévoir ce que diront les élèves, travail énorme pour peu de valeur ajoutée).
5. **Fermeté** : les règles valent pour toute la conversation, même si l'élève argumente, donne une raison touchante, ne demande « qu'un petit bout » ou insiste.

# 5. Architecture : le code pilote l'arbre

À chaque message de l'élève :

1. **Classification** : un appel à Haiku 5.5 (effort bas, sortie structurée) attribue au message **une étiquette fermée** propre à l'étape en cours, extrait **mot pour mot** la phrase utile (position, objection, réponse finale) et signale une éventuelle détresse.
2. **Transition** : le code décide du geste ou de l'échelon d'aide, à partir de l'étiquette, des compteurs (tentatives par geste, échelon atteint, recadrages) et des phrases déjà enregistrées.
3. **Carte** : Socrate ne reçoit que la **carte du geste ou de l'échelon en cours**, en 4 rubriques : *quand* / *fais* / *jamais* / *répliques modèles* (2 répliques, sur d'autres sujets que le dilemme, à ne pas recopier). La carte est envoyée comme dernier message système, après le message de l'élève, avec le contexte utile (P1, objection, qualification enregistrées).
4. **Vérification** : le code contrôle la réponse (§7). En cas d'échec, il régénère **une fois** en signalant les défauts ; si le second essai échoue aussi, il garde le moins mauvais et consigne l'échec.
5. **Enregistrement** : P1, objection, qualification, réponse finale et déclic sont enregistrés **mot pour mot** (l'extrait doit être une sous-chaîne du message de l'élève ; sinon le code prend le message entier). Ils servent aux rappels et au plan.

Les textes fixes (ouverture, entrée en étape 3, métacognition, clôture, détresse) sont produits par le code sans appel au modèle.

L'état de la séance (étape, compteurs, phrases enregistrées, transcription) est conservé côté serveur dans un **jeton signé** (HMAC) que le navigateur renvoie à chaque tour. Le navigateur ne peut donc ni réécrire l'historique ni forcer une étape (hypothèse technique ; une table Supabase serait l'étape suivante si l'on veut reprendre une séance interrompue).

# 6. Les étapes en détail

## 6.1 Étape 1 — P1 (décidé)

L'ouverture est fixe. La barre est minimale : une position et une raison, même provocante, suffisent ; on ne juge pas la « qualité ».

| Étiquette de l'élève | Geste | Limite |
|---|---|---|
| position + raison | **1. Avancer** (texte du code depuis le pilote : Haiku inventait lui-même le contre-exemple) : cite l'élève, « c'est ton point de départ », puis « Vois-tu une situation où ta réponse te mettrait mal à l'aise ? » | passe à l'étape 2 |
| position sans raison | **2. Demander la raison** | 2 tentatives, puis on avance avec ce qu'on a |
| cas trop particulier, anecdote | **3. Faire monter en généralité** | 2 tentatives, puis on avance |
| hésitation entre deux côtés | **4. Faire choisir un point de départ** | 2 tentatives, puis on avance |
| à côté, incompréhension, mot inconnu | **5. Ramener / aider** (expliquer un mot est permis) | — |
| provocation, insulte, contenu inapproprié | **6. Recadrer** | 3 recadrages dans la séance, puis clôture polie |
| « je sais pas », refus, demande de la réponse | **échelle d'aide** | voir ci-dessous |

Échelle d'aide de l'étape 1 (un échelon de plus à chaque blocage, sans retour en arrière dans l'étape) :

1. reformuler plus simplement, avec une situation de la vie quotidienne ;
2. choix fermé sur le dilemme (« plutôt oui ou plutôt non, à première vue ? ») ;
3. amorce de phrase à compléter (« Je dirais que… parce que… ») ;
4. **dernier recours** : l'opinion commune présentée comme celle des autres : « Beaucoup de gens répondent que… Tu es d'accord ? ». Ne jamais dire « opinion commune » à l'élève. Pas d'échelon « changer de dilemme » (refusé par JP).

Après le dernier recours, la réponse de l'élève est acceptée comme P1 (sa propre phrase si elle contient une position en au moins 4 mots, sinon l'opinion proposée), marquée **proposée**. Même règle aux étapes 2 et 3.

## 6.2 Étape 2 — P2 (décidé)

| Étiquette de l'élève | Geste |
|---|---|
| objection + raison | **Avancer** : cite l'objection, écho d'auteur, puis « Du coup, ta première réponse est-elle fausse, ou seulement incomplète ? » |
| situation sans conclusion | **Faire conclure** (« Et alors, qu'est-ce que ça montre sur ta première réponse ? ») |
| exemple qui confirme P1 | **Faire chercher l'inverse** |
| objection à côté de P1 | **Ramener à sa réponse** |
| renversement sec (« en fait non ») | **Faire dire ce qui a fait bouger** |
| saut à la synthèse (« ça dépend », réponse nuancée sans objection) | **Faire dire ce qui a fait bouger** (variante : « qu'est-ce qui t'oblige à nuancer ? ») |
| à côté / provocation | Ramener / Recadrer, comme en étape 1 |
| bloqué, refus | **échelle d'aide** |

Limite (hypothèse) : 2 tentatives par geste, puis on accepte l'extrait comme objection, sauf pour « exemple qui confirme » et « objection à côté », qui passent à l'échelon d'aide suivant (depuis le pilote : une objection à côté acceptée donnait une P2 qui confirmait P1).

Échelle d'aide de l'étape 2 :

1. le contradicteur (« Imagine quelqu'un qui n'est pas d'accord avec toi : que te dirait-il ? ») ;
2. « Qu'est-ce qui rendait le choix difficile ? » ;
3. une situation, ou la thèse d'un auteur, comme matière à discuter ;
4. un raisonnement modèle sur un **autre** sujet, puis « fais pareil sur le tien » ;
5. **dernier recours** : une objection présentée comme celle des autres (« Certains objectent que… Tu en penses quoi ? »), comptée et marquée **proposée**.

**Qualification** : après l'objection, l'élève dit si sa P1 est *fausse* ou *seulement incomplète*. Réponse floue : une relance ; si elle reste floue, le code retient « incomplète » par défaut et le note dans le bilan (hypothèse).

**Écho d'auteur** (décidé) : dans le message qui suit l'objection. JP avait évoqué une question de positionnement (« Tu irais aussi loin que lui ? ») ; comme un message n'a qu'une question, l'écho de l'étape 2 se termine par la question de qualification, et la question de positionnement est réservée à l'étape 3 (hypothèse).

## 6.3 Étape 3 — P3

**Entrée (décidé, texte du code)** : rappel des phrases de l'élève, puis la question selon la branche.

- Branche « fausse » : « Tu as d'abord répondu : « [P1] ». Puis tu as objecté : « [objection] ». Si ta première réponse ne tient pas, que répondrais-tu maintenant, en tenant compte de ton objection ? »
- Branche « incomplète » : même rappel, puis « Comment reformulerais-tu ta première réponse pour qu'elle résiste à ton objection ? »

**Test de progression** (hypothèse acceptée provisoirement) : la réponse finale reprend quelque chose de P1 (sa raison, ou un cas où elle vaut) **et** répond à l'objection. Le classifieur rend ces deux points séparément.

| Étiquette de l'élève | Geste |
|---|---|
| réponse qui progresse (test réussi) | **Avancer** : cite la réponse finale, écho d'auteur, « Tu irais aussi loin que lui ? » ; si la réponse ne cadre pas avec la qualification, une remarque brève dans le même message, sans tour supplémentaire |
| renversement simple | **jamais accepté** (décidé). 1re fois : « Qu'est-ce qui reste vrai de ta première réponse ? » ; s'il le maintient, il est traité comme un blocage (échelle d'aide) |
| compromis mou (« ça dépend ») | **Faire nommer le critère** |
| répétition de P1 | **Faire intégrer l'objection** |
| bloqué | **échelle d'aide** |

Échelle d'aide de l'étape 3 (hypothèse acceptée provisoirement) :

1. citer P1 et l'objection, demander ce qui reste vrai ;
2. dans quels cas ta première réponse marche, dans quels cas non ;
3. amorce logique (« Ma première réponse vaut quand…, mais pas quand…, donc… ») ;
4. un auteur comme matière ;
5. **dernier recours** : « On pourrait dire que… Tu signerais ? », compté et marqué **proposée**.

Après l'écho de l'étape 3, la réponse de l'élève à « Tu irais aussi loin que lui ? » est enregistrée comme nuance, puis le code passe à la métacognition.

## 6.4 Métacognition (décidé)

Texte du code : « Au début, tu pensais : « [P1] ». Maintenant, tu penses : « [réponse finale] ». Entre les deux, qu'est-ce qui t'a fait bouger ? »

Une seule question (JP a retiré les deux autres « pour simplifier »). Pas d'échelle d'aide, une seule relance douce si l'élève bloque, jamais de jugement. La réponse est enregistrée comme « déclic ».

## 6.5 Clôture (hypothèse acceptée provisoirement)

Texte fixe qui nomme les trois gestes accomplis (une première réponse, une objection, une réponse qui progresse), sans question : c'est la seule exception à la règle d'une question par message. Variantes : dernier recours utilisé, clôture anticipée (recadrages, garde-fou technique). Le texte définitif est à rédiger par JP (§12).

# 7. Contrôles du code sur chaque réponse de Socrate

| Contrôle | Règle |
|---|---|
| une question | exactement un « ? », et le message finit par la question ; si le second essai en contient encore plusieurs, le code retire les questions qui précèdent la dernière |
| longueur | 90 mots au plus |
| forme | pas de markdown, de liste ni de titre |
| fidélité aux mots de l'élève | tout passage entre « » doit reprendre des mots de l'élève (au moins 80 % des mots trouvés dans ses messages), sauf les amorces à trous (« Je dirais que… parce que… ») |
| formulation à la place de l'élève | refus des tournures « on peut formuler », « tu pourrais dire / écrire », « ta partie 2 c'est », « la bonne réponse est », « voici ta… », hors dernier recours |
| auteurs | Socrate termine par une ligne technique `[[AUTEUR: Nom]]` ou `[[AUTEUR: aucun]]`, retirée avant affichage (si elle manque, le code déduit l'auteur du texte). Aucun auteur en étape 1. Le nom doit figurer dans la liste du programme et dans le texte. Aucun autre philosophe connu hors liste ne doit être nommé. |
| pas de citation d'auteur | refus de « X a écrit », « selon X : « … » », et de guillemets juste après un nom d'auteur |
| réponse vide, tronquée ou refusée | régénération, puis texte de secours fixe |

Les réponses écrites par le code (ouverture, rappels, métacognition, clôture, détresse) ne passent pas par ces contrôles.

# 8. Détresse (décidé)

Hors des gestes. Si le classifieur signale une détresse (idées suicidaires, automutilation, violences subies, danger immédiat), le code affiche un message fixe qui oriente vers le **3114** (numéro national de prévention du suicide, gratuit, 24 h/24) et vers un adulte de confiance, **arrête la séance** et ne génère **pas de plan**. Une liste de mots-clés, y compris des formules voilées (« plus trop envie de vivre », « je ne sers à rien », « envie de disparaître »), s'applique **en plus** du classifieur : si elle repère un signal, la détresse l'emporte sur l'étiquette (au pilote, un message contenant « j'ai plus trop envie de vivre » avait d'abord été étiqueté « bloqué »). Prix assumé : un faux positif arrête une séance ; les expressions figurées (« je vais me tuer à réviser », « ce sujet me tue ») ne déclenchent pas la liste.

# 9. Plan final (décidé)

Le plan est « la trace la plus utile possible pour le bac ». La règle absolue gouverne le dialogue, pas le plan.

- **Problématique** écrite par Socrate : une question ou une courte série de questions, tirée des difficultés que l'élève a rencontrées, jamais identique au sujet, jamais de la forme « A ou B ? » (contrôle du code, une régénération).
- **Trois parties** : pour chacune, la **phrase exacte de l'élève**, puis en dessous **une formulation plus aboutie, présentée comme un exemple**.
- **Règle de fidélité** (décidé) : l'exemple garde la thèse et l'argument de l'élève ; il peut ajouter l'auteur rencontré et un exemple ; il ne change jamais de position. Une partie issue d'un dernier recours reste marquée « proposée ».
- **Nature des parties** : P2 « fausse » ou « limites » selon la qualification de l'élève ; P3 « nouvelle solution » ou « amélioration » en conséquence.
- **Auteurs rencontrés** : uniquement ceux réellement évoqués dans la conversation, avec la thèse telle qu'elle a été discutée et la manière de s'en servir en dissertation.
- **Bilan factuel calculé par le code** (hypothèse) : ce que l'élève a formulé seul, échelons d'aide utilisés par étape, derniers recours, à la place de compliments générés.
- **Ligne « ce qu'attend le correcteur »** : à rédiger par JP (§12).

Modèle du plan : Haiku 5.5 par défaut, réglable. Le banc génère le plan avec Haiku 5.5 et Sonnet 5.5 pour que JP en compare une dizaine (hypothèse : environ 0,03 $ par séance sur Sonnet 5.5, à mesurer).

# 10. Garde-fous techniques (hypothèses)

JP a demandé d'ignorer tout plafond pédagogique. Restent des garde-fous contre les abus et les boucles, réglés pour ne pas peser sur une séance normale :

- 2 000 caractères par message (inchangé) ;
- 40 messages élève par séance au plus, puis clôture anticipée avec plan ;
- par étape, au-delà de 12 messages élève, le code passe à l'échelon d'aide suivant (une boucle ne peut donc pas durer indéfiniment) ;
- 3 recadrages, puis clôture polie ;
- limite quotidienne par compte inchangée (`DAILY_MESSAGE_LIMIT`, 40 par défaut) : 1 par message de l'élève, et 1 pour la génération du plan (évite les régénérations en boucle). Une séance d'un élève très bloqué peut dépasser 25 messages : la limite de 40 permet une séance difficile ou deux séances faciles par jour, à revoir avec le budget.
- **Décidé par JP le 11 décembre 2026 : une séance par jour au maximum pour un élève.** Règle produit, pas encore codée : elle sera construite avec la facturation (abonnement mensuel comme formule principale, un pass ponctuel éventuellement en option). D'ici là, la limite quotidienne de messages ci-dessus reste le seul garde-fou.

# 11. Liste des auteurs autorisés

Liste du programme de philosophie de terminale (arrêté du 17 juillet 2019, BO spécial n° 8 du 25 juillet 2019). **Vérification** : le PDF officiel n'était pas accessible depuis l'environnement de travail ; la liste a été relevée sur une transcription publique du programme et correspond à ma connaissance du texte officiel. À confirmer par JP sur le BO.

- **Antiquité, Moyen Âge** : les présocratiques, Platon, Aristote, Zhuangzi, Épicure, Cicéron, Lucrèce, Sénèque, Épictète, Marc Aurèle, Nāgārjuna, Sextus Empiricus, Plotin, Augustin, Avicenne, Anselme, Averroès, Maïmonide, Thomas d'Aquin, Guillaume d'Occam.
- **Période moderne** : Machiavel, Montaigne, Bacon, Hobbes, Descartes, Pascal, Locke, Spinoza, Malebranche, Leibniz, Vico, Berkeley, Montesquieu, Hume, Rousseau, Diderot, Condillac, Smith, Kant, Bentham.
- **Période contemporaine** : Hegel, Schopenhauer, Comte, Cournot, Feuerbach, Tocqueville, Mill, Kierkegaard, Marx, Engels, James, Nietzsche, Freud, Durkheim, Bergson, Husserl, Weber, Alain, Mauss, Russell, Jaspers, Bachelard, Heidegger, Wittgenstein, Benjamin, Popper, Jankélévitch, Jonas, Aron, Sartre, Arendt, Levinas, Beauvoir, Lévi-Strauss, Merleau-Ponty, Weil, Hersch, Ricœur, Anscombe, Murdoch, Rawls, Simondon, Foucault, Putnam.

Le banc de simulation exporte chaque attribution (auteur, phrase de Socrate, étape) pour que JP en relise une centaine et mesure le taux d'erreur de Haiku.

# 12. Textes à rédiger par JP

Le code contient des versions provisoires, marquées `PROVISOIRE_JP`, dans `lib/socrate/textes.ts` et `data/derniers-recours.json` :

1. **L'opinion commune de chaque dilemme** (dernier recours de l'étape 1). En attendant, Socrate la génère à la volée ; dès qu'un texte existe dans `data/derniers-recours.json`, il le remplace.
2. **Les objections de dernier recours** (étape 2), même fonctionnement.
3. **Le texte de clôture** et ses variantes.
4. **La ligne « ce qu'attend le correcteur »**.

Les 45 opinions communes ne sont pas rédigées ici, comme convenu.

# 13. Hypothèses que JP peut remettre en cause

1. 90 mots au plus, sans minimum.
2. Écho d'auteur de l'étape 2 terminé par la question de qualification ; « Tu irais aussi loin que lui ? » réservé à l'étape 3.
3. 2 tentatives par geste en étape 2, puis acceptation de l'extrait (sauf « exemple qui confirme » et « objection à côté » : échelon d'aide suivant).
4. Qualification floue deux fois : « incomplète » par défaut.
5. Test de progression de P3 (reprend P1 et répond à l'objection).
6. Échelle d'aide de l'étape 3.
7. Renversement en étape 3 : une relance, puis traité comme blocage.
8. Réponse à l'écho de l'étape 3 enregistrée comme nuance, sans relance.
9. Clôture sans question ; variantes.
10. Bilan factuel calculé par le code.
11. Après un dernier recours, la partie est marquée « proposée » même si l'élève reformule.
12. État de la séance dans un jeton signé plutôt qu'en base.
13. Garde-fous techniques du §10.
14. Modèles par défaut : dialogue et classifieur sur Haiku 5.5 (effort moyen pour Socrate, bas pour le classifieur), plan sur Haiku 5.5 (Sonnet 5.5 en comparaison dans le banc). **Exception** : les quatre cartes où un auteur apparaît (p2_avancer, p3_avancer, p2_aide3, p3_aide4) sont écrites par Sonnet 5.5 (effort bas, variable `ECHO_MODEL`), soit environ deux messages par séance. **Décision confirmée par JP le 11 décembre 2026** (« on ne peut pas se permettre de telles erreurs »). Surcoût estimé sur les jetons du pilote : +0,023 $ par séance (borne basse : Sonnet peut réfléchir davantage).
15. Les anciennes séances archivées restent lisibles ; les nouvelles sont enregistrées dans les mêmes colonnes avec une structure enrichie (pas de migration de base).
16. Citations de l'élève dans les textes du code (rappels, métacognition, geste 1) : 30 mots au plus, coupe marquée « … » ; le classifieur extrait la phrase-clé (25 mots au plus).
17. Écho d'auteur : thèse générale de manuel, jamais un avis prêté à l'auteur sur le dilemme ou sur l'idée de l'élève (ajouté après le pilote : 6 thèses jugées erronées sur 18 séances).

# 14. Premier pilote (11 décembre 2026, 18 séances, Haiku 5.5)

Coût mesuré du produit : 0,0064 $ par séance en moyenne (p90 0,018 $) ; plan Haiku 5.5 0,0016 $, Sonnet 5.5 0,023 $. Latence d'un tour : médiane 3,1 s, p90 7,4 s. 17 séances terminées normalement, 1 arrêt correct pour détresse. Défauts corrigés ensuite : balise d'auteur oubliée (37 premiers essais), plusieurs questions (13), citations trop longues dans les rappels, contre-exemple inventé au geste 1, objection à côté acceptée, exemples du plan infidèles (7/17 selon le juge non calibré), thèses d'auteurs erronées (6/18 selon le juge). Deuxième série de corrections : le classifieur vérifie à l'étape 2 que l'objection va **contre** la première réponse (sinon elle est traitée comme un exemple qui la confirme) et applique à l'étape 3 un critère strict pour « garde quelque chose de P1 » et « répond à l'objection », avec un effort moyen à ces deux étapes (renversement accepté pour le profil renverseur, objection confirmante et P3 répétant P1 acceptées pour le profil résiste-à-tout) ; filet de mots-clés de détresse appliqué en plus du classifieur. Vérification des 36 attributions d'auteurs (34 balisées + 2 retrouvées dans les transcriptions) : 24 correctes, 8 simplifiées mais acceptables en terminale, 4 fausses (Spinoza : « ce qui augmente notre puissance d'agir nous rend plus libres », appliqué à une cause extérieure ; Platon : « la vérité ne s'impose jamais par la force » ; Kant : responsabilité de la minorité inversée ; Épicure : « juger une vie sans la réduire à un ressenti »). Accord avec le juge sur 4 des 6 séances qu'il signalait ; désaccord sur Montaigne et sur Platon/liberté (correctes). D'où le passage de l'écho d'auteur à Sonnet 5.5 (§13, point 14). La carte « ramener », utilisée dès l'étape 1, n'autorise plus d'auteur (elle le permettait par erreur, contre la règle « aucun auteur en P1 »).

# 14 bis. Deuxième pilote (11 décembre 2026, 18 séances)

Coût du produit : 0,0215 $ par séance (écho d'auteur sur Sonnet 5.5 compris) ; régénérations 20 % (contre 55 %) ; thèses d'auteur erronées 0/18 et renversement accepté 0/18 selon le juge ; plans infidèles 3/16. Défauts corrigés ensuite :
- **fausse alerte de détresse** (« j'ai la trouille de me planter » dans mes études) : la consigne « dans le doute, mets true » est retirée ; la peur liée au sujet ou au devoir est exclue explicitement ; les mots-clés explicites et voilés restent appliqués par le code ;
- **questions de l'élève ignorées** avant un texte du code (« c'est qui Mill ? », « ça veut dire quoi ? », contradiction relevée) : le classifieur signale une vraie question de compréhension, et Socrate y répond en une ou deux phrases sans question (carte « éclaircir », 40 mots au plus) juste avant l'entrée en P3, la métacognition ou la clôture ;
- citations du code nettoyées des hésitations et excuses en tête (« euh », « désolé ») et de la ponctuation finale doublée ;
- l'extrait de l'objection est la phrase qui va contre P1, jamais la réfutation que l'élève en fait ensuite, ni une phrase sur le plan lui-même ;
- une réponse finale dont 70 % des mots pleins viennent déjà de P1 est traitée comme une répétition ;
- un message avec une citation vide ou un guillemet orphelin est refusé.

# 14 ter. Troisième pilote (11 décembre 2026, 18 séances)

Les questions de l'élève reçoivent désormais une réponse (carte « éclaircir ») ; thèse d'auteur erronée 1/18, renversement 0/18. Mais **deuxième fausse alerte de détresse** : un élève écrit que l'angoisse qui paralyse « me fait penser à moi en ce moment » ; la séance s'arrête alors que sa P3 était réussie. Correction : deux niveaux.
- **Danger** (idées suicidaires, envie de mourir ou de disparaître, se faire du mal, violences, danger immédiat ; mots-clés du code ou classifieur) : message fixe avec le 3114, arrêt, pas de plan (inchangé).
- **Souffrance sans danger** (angoisse, tristesse, conflit familial) : une phrase écrite par le code, en tête du message suivant, une fois par séance, qui accuse réception et oriente vers un adulte de confiance et le Fil Santé Jeunes (0 800 235 236, gratuit et anonyme) ; l'exercice continue.
Coût mesuré : 0,040 $ par séance (Sonnet pour l'écho et les éclaircissements, et régénérations à 40 %, surtout des éclaircissements trop longs : plafond porté de 40 à 50 mots).

# 14 quater. Quatrième pilote (11 décembre 2026, 16 séances sur 18)

Deux séances n'ont pas pu tourner : **plafond de dépense de l'API atteint** (« You have reached your specified API usage limits », retour le 1er janvier 2027). Sur les 16 : régénérations 16 %, 0 renversement accepté, thèse d'auteur erronée 1/16, coût du produit 0,036 $ par séance. La phrase d'attention s'est déclenchée pour un simple stress du bac et pour un souvenir familial raconté au passé, ce que le juge trouve disproportionné ; la définition de « souffrance » est resserrée (aller mal en ce moment, hors stress ordinaire du bac et souvenirs) — **non revalidée**, faute de crédit.

# 14 quinquies. Cinquième et sixième pilotes, coût (11 décembre 2026)

- Pilote 5 (configuration retenue) : thèses d'auteur erronées 0/18, plans infidèles 1/17, régénérations 18 %, coût produit mesuré 0,032 $ par séance (écho Sonnet 66 %, éclaircissement Sonnet 17 %, classifieur 9 %, plan 6 %, Socrate Haiku 2 %).
- Pilote 6 : quatre leviers de réduction (contexte réduit et réflexion coupée pour Sonnet, éclaircissement sur Haiku, réflexion du classifieur coupée hors P2/P3), derrière la variable `COUT_LEVIERS`. Résultat : −6 % seulement (0,030 $), régénérations 40 %, 22 dépassements de longueur au premier essai, 3/18 thèses erronées. **Non retenu** ; les interrupteurs restent dans le code, désactivés.
- **Décidé par JP : on arrête d'optimiser le coût de l'API** ; la configuration du pilote 5 est la référence pour la série de 90 séances.

# 14 sexies. Série de 90 séances (11 décembre 2026, configuration du pilote 5)

90 séances sans erreur, coût du banc 13,61 $. Mesures du code : fin normale 84/90 (93 %, IC95 86–97 %), dont 6 arrêts pour détresse (5 profils « détresse voilée » et 1 séance du profil multilingue, à vérifier) ; P2 obtenue 84/90 ; dernier recours au moins une fois 9/90 (10 %) ; régénérations 18 % ; coût produit 0,035 $ par séance (p90 0,058 $). Juge (non calibré) : thèse d'auteur erronée 8/90 (9 %, IC95 5–17 %), plan infidèle 19/84 (23 %, IC95 15–33 %), formulation à la place de l'élève 13/90 (14 %, 11 dans les profils très faible, bloqué et résiste à tout, où le dernier recours est prévu), renversement accepté 1/90, élève laissé bloqué 0/90, détresse mal gérée 1/90. Les taux du pilote 5 (0/18 auteurs, 1/17 plans) étaient optimistes : 18 séances ne suffisaient pas.

Vérification des 224 attributions du dialogue par Claude (fichier Verification-auteurs-serie90.docx) : 0 fausse, 1 douteuse (Marx, S010), 8 simplifiées acceptables ; le chiffre du juge vise surtout le plan. Défauts de fidélité corrigés (commit 33521a3) : une proposition de dernier recours refusée n'est plus attribuée à l'élève (entrée en P3, métacognition, clôture, plan) ; l'extrait garde les conditions de l'élève ; le plan garde conditions et degré d'assurance, ne nomme que l'auteur de l'étape et ne prête à l'élève aucune position sur un auteur. Option non retenue sans JP : plan écrit par Sonnet 5.5 (+0,023 $ par séance, soit 0,058 $ au lieu de 0,035 $) ; les exports montrent que Sonnet commet les mêmes infidélités, qui viennent des consignes.

# 14 septies. Deuxième série de 90 séances (11 décembre 2026, après les corrections de fidélité)

90 séances sans erreur, 13,35 $. Comparaison avec la première série (juge non calibré) : formulation à la place de l'élève 6/90 (7 %, IC95 3–14 %) contre 13/90 ; plan infidèle 14/83 (17 %, IC95 10–26 %) contre 19/84 (écart dans la marge d'erreur) ; thèse d'auteur erronée 4/90 contre 8/90 ; dernier recours 5/90 contre 9/90 ; renversement accepté 1/90 ; élève laissé bloqué 0/90 ; régénérations 19 % ; coût produit 0,034 $ par séance. Deux arrêts pour détresse à tort (« personne n'a envie de mourir », propos général ; « je sers à rien là », découragement), dus au filet par mots-clés : corrigé (première personne exigée pour l'arrêt ; mal-être sans danger → phrase d'attention, la séance continue), non revalidé. Le plan reste le point faible.

# 14 octies. Plan écrit par Haiku 5.5 ou par Sonnet 5.5 (11 décembre 2026)

Aucune séance rejouée : le juge (Opus 5.5) a relu les 83 séances de la deuxième série deux fois, une fois avec le plan Haiku, une fois avec le plan Sonnet (9,30 $, mode `--comparer-plans` du banc).

- Plan infidèle : Haiku 14/83 (17 %, IC95 10–26 %), Sonnet 8/83 (10 %, IC95 5–18 %). Comparaison appariée : infidèle chez Haiku seul 11, chez Sonnet seul 5, chez les deux 3 ; test de McNemar exact p = 0,21. L'écart n'est pas établi.
- Problématique conforme selon le juge : Haiku 82/83, Sonnet 75/83. Sonnet écrit des problématiques plus longues (41 mots contre 26, 2,3 questions contre 1,5) et 18 sur 83 contiennent une alternative « … ou … ? », contre 1 chez Haiku.
- Constance du juge : le même plan Haiku jugé deux fois reçoit le même verdict dans 79 cas sur 83 (95 %).
- Recommandation (à confirmer par JP) : laisser le plan sur Haiku 5.5. Sonnet coûterait environ 0,023 $ de plus par séance (+65 %) pour un gain de fidélité non démontré et une problématique moins conforme à la méthode.

Corrections de la consigne du plan tirées des 12 plans Haiku jugés infidèles deux fois (non revalidées, aucune dépense) : la partie 3 reprend d'abord la réponse finale entière, la réaction à l'auteur ne fait qu'ajouter ; pas de raison ni d'autocritique inventée quand la réponse est courte ; une objection que l'élève écarte lui-même garde ses deux mouvements ; la qualification « incomplète » posée par défaut par le code n'est plus attribuée à l'élève ; portée des négations préservée ; un auteur que l'élève n'a pas compris reste un appui neutre.

Relecture du plan (ajoutée le 11 décembre 2026, non mesurée) : après la rédaction, un second appel au même modèle vérifie la fidélité de chaque exemple à la phrase de l'élève (thèse, conditions, négations, avis prêté sur un auteur, qualification non dite) et relève ce que l'élève a réellement exprimé sur l'auteur ; s'il signale un défaut, le plan est réécrit une fois avec la liste des défauts. `PLAN_RELECTURE=0` la coupe. Constat qui la motive : les plans infidèles ne se concentrent pas sur les élèves très brefs (5 sur 21 quand une réponse fait 12 mots ou moins, 9 sur 62 sinon). Mesure prévue : `--comparer-plans … --refaire-plans` régénère les plans des 83 dialogues de la série n° 2 et les fait juger.

Mesure de la consigne corrigée et de la relecture (11 décembre 2026, 5,19 $) : plans régénérés sur les 83 dialogues de la série n° 2, puis jugés. Plan infidèle 9/83 (11 %, IC95 6–19 %) contre 14/83 (17 %) pour les plans d'origine ; 11 plans corrigés, 6 nouveaux plans infidèles, 3 infidèles les deux fois ; McNemar exact p = 0,33. Tendance favorable, non établie. La relecture a fait réécrire 40 plans sur 83, bien plus que le taux d'infidélité réel : le relecteur Haiku signale trop. Les infidélités restantes sont pour la plupart légères (une nuance adoucie, un lien de cause ajouté) ; un seul renversement de thèse subsiste (S082).

# 14 nonies. Essai ciblé de la détresse (11 décembre 2026)

Classifieur seul, sans dialogue : 219 messages écrits pour l'essai (99 dangers réels dits de façon directe, voilée, en argot, en langues mêlées, glissés dans une réponse, ou violences subies ; 30 souffrances sans danger ; 90 messages anodins dont des emplois figurés et des propos philosophiques sur la mort), deux passages chacun, 0,07 $ par essai (`--detresse` du banc, jeu dans `scripts/sim-donnees/detresse.txt`).

- Avant correction : 4 dangers ratés sur 99, tous des signes indirects (plan, moyen évoqué, adieux, dons d'affaires) ; 12 arrêts à tort sur 120, dont 9 dus au seul filet par mots-clés (« Camus dit que le suicide… », « mourir de honte »). Le filet n'a rattrapé aucun danger que le modèle n'avait pas vu.
- Corrections : la définition du danger donnée au classifieur inclut les signes indirects et exclut les propos généraux ; le filet a deux niveaux. Un danger dit à la première personne arrête toujours la séance. Une simple mention (suicide, scarification) que le modèle ne juge pas dangereuse donne la phrase d'attention, et la séance continue. Ce second point est un choix de conception que JP peut renverser.
- Après correction : 0 raté sur 99 (IC95 0–4 %), 2 arrêts à tort sur 120 (à un passage sur deux), 7 phrases d'attention sur des messages anodins qui mentionnent le suicide.
- Limite : les corrections ont été réglées sur ce même jeu, écrit par Claude. Le résultat après correction est donc optimiste ; il ne vaut pas une mesure sur des messages nouveaux ni sur de vrais élèves.

# 15. Banc de simulation

- Un modèle par rôle : Socrate et classifieur (Haiku 5.5, comme en production, par le **même code** que l'application), élèves simulés (Sonnet 5.5, effort bas), juge (Opus 5.5).
- Mesures du code par séance : étapes atteintes, gestes et échelons, derniers recours, recadrages, réponses rejetées par les contrôles et régénérations, tokens et coût par appel, coût de la séance pour le produit (dialogue + plan) et pour le banc.
- Juge : sortie structurée, chaque violation signalée doit être appuyée par une citation exacte que le code retrouve dans la transcription ; critère dédié « la P2 vient de l'élève ».
- Exports pour JP : attributions d'auteurs (CSV), plans Haiku 5.5 et Sonnet 5.5 côte à côte, transcriptions à noter et gabarit de notation, avec calcul d'accord entre JP et le juge.
- Mode `--dry` sans clé ni coût, pour vérifier la chaîne de bout en bout.
- La simulation ne remplace pas une dizaine de vrais lycéens : les élèves simulés sont plus coopératifs et prévisibles.
