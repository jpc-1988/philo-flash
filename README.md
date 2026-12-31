# PhiloDilemme
Tuteur socratique IA pour la préparation de l'épreuve de philosophie du bac (terminale).

Stack : Next.js (App Router) + Supabase + API Anthropic, déployé sur Vercel.
Schéma de base de données : `supabase/migrations/`.

## Socrate
- **v4 (en ligne)** : `lib/socrate4/`. Un appel à Claude Sonnet 5.5 par message, guidé par les principes validés par JP
  (`principes.ts`) ; le code tient la détresse, la présence d'un auteur avant le bilan, la forme des messages et la fidélité du plan aux phrases de l'élève.
- **v3 (première version)** : `lib/socrate/`, spécification dans `docs/specification-socrate-v3.md`. Réactivable avec `SOCRATE_VERSION=3`.
  La v4 en garde le classifieur de détresse (`classer`), les textes fixes, la liste des auteurs et la signature des séances.

La séance voyage dans un jeton signé (`lib/socrate/jeton.ts`) ; une copie est gardée en base tant que le plan n'est pas produit.
Les droits (dilemmes gratuits, un par jour, formule) sont décidés par les fonctions SQL de `supabase/migrations/`, jamais par le navigateur.

## Vérifications
```
npm run typecheck
npm test              # filet de détresse, plan, jetons, règles d'accès des routes, paiement (faux Stripe) : ni clé ni coût
npm run test:base     # migrations et règles d'accès sur un Postgres d'essai (PGHOST, PGUSER…)
npm run test:site     # compile, puis joue le site entier dans Chrome : même Postgres d'essai, faux modèle (CHROMIUM=chemin si Chrome n'est pas installé)
```
GitHub les lance sur chaque pull request (`.github/workflows/verifications.yml`).

## Variables d'environnement (Vercel)
| Variable | Rôle | Défaut |
|---|---|---|
| `ANTHROPIC_API_KEY` | clé API | — |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase | — |
| `STRIPE_SECRET_KEY` | clé secrète Stripe. Absente : commandes fermées. Clé de test : vrai parcours Stripe sans débit. Clé réelle refusée sans `NEXT_PUBLIC_PAIEMENT_REEL=1`, clé de test refusée avec | — |
| `STRIPE_WEBHOOK_SECRET` | secret de signature du webhook `/api/paiement/webhook` (événements `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `customer.subscription.updated`, `customer.subscription.deleted`, `charge.refunded`, `charge.dispute.created`, `charge.dispute.updated`, `charge.dispute.closed`) | — |
| `SUPABASE_SERVICE_ROLE_KEY` | clé de service Supabase, utilisée par le webhook et la résiliation (`subscriptions`), et pour clore un dilemme après l'arrêt de sécurité | — |
| `NEXT_PUBLIC_PAIEMENT_REEL` | `1` : vente réelle (les pages cessent d'annoncer le mode test, le bouton devient « Commander avec obligation de paiement »). À poser en même temps que la clé et le secret de webhook réels, puis redéployer | mode test |
| `STRIPE_MANAGED_PAYMENTS` | `1` : Stripe vend comme marchand officiel (à activer d'abord dans son tableau de bord) | désactivé |
| `STRIPE_TAX_CODE` | code fiscal du produit | `txcd_10105001` |
| `SOCRATE_STATE_SECRET` | signe l'état de séance (à garder : le changer rend illisibles les conversations en cours ; absent, il est dérivé de la clé API, avec le même effet quand elle change) | — |
| `RELECTURE_MODEL` | modèle qui relit chaque thèse prêtée à un philosophe | `claude-opus-5-6` |
| `DIALOGUE_MODEL`, `PLAN4_MODEL` | modèles du dialogue et du plan v4 | `claude-sonnet-5-5` |
| `FREE_DILEMMAS` | dilemmes gratuits par adresse email ; plafonné aussi en base (`gratuites_max`, migration 0008) | `3` |
| `SOCRATE_MODEL`, `SOCRATE_EFFORT` | v3 seulement : modèle et effort de Socrate | `claude-haiku-5-5`, `medium` |
| `CLASSIFIER_MODEL`, `CLASSIFIER_EFFORT` | classifieur des messages de l'élève | `claude-haiku-5-5`, `low` |
| `PLAN_MODEL`, `PLAN_EFFORT` | v3 seulement : plan final | `claude-haiku-5-5`, `medium` |
| `ECHO_MODEL`, `ECHO_EFFORT`, `COUT_LEVIERS`, `PLAN_RELECTURE` | v3 seulement : réglages (`lib/socrate/llm.ts`) | — |
| `NEXT_PUBLIC_VENDEUR_ADRESSE`, `NEXT_PUBLIC_VENDEUR_TELEPHONE` | coordonnées du vendeur dans les CGV | — |
| `NEXT_PUBLIC_REPRESENTANT_NOM`, `NEXT_PUBLIC_REPRESENTANT_EMAIL` | représentant dans l'UE, après signature du mandat | — |
| `ALERTE_DEPENSE_USD` | un email à chaque palier de ce montant dépensé chez Anthropic dans la journée (15 $, 30 $…), tous comptes réunis. `0` : pas d'alerte | `15` |
| `ARRET_GRATUITS_USD` | dépense du jour des comptes gratuits et invités à partir de laquelle ils ne commencent plus de nouveau dilemme, jusqu'à minuit (Paris). Les séances commencées et les abonnés ne sont jamais bloqués. `0` : aucun nouveau dilemme gratuit | `50` |
| `RESEND_API_KEY` | clé Resend, pour envoyer ces emails (droit d'envoi seul). Absente : l'alerte est seulement notée dans la table `alertes` | — |
| `ALERTE_EMAIL` | adresse qui reçoit les alertes | `NEXT_PUBLIC_CONTACT_EMAIL` |
| `ESSAI_ALERTE_SECRET` | 32 caractères au moins, le temps d'un essai : `curl -X POST -H "Authorization: Bearer …" https://philodilemme.com/api/essai-alerte` envoie un email d'essai à l'adresse des alertes, sans rien noter. À retirer ensuite | absente : route fermée |
| `DAILY_MESSAGE_LIMIT` | messages élève par compte et par jour | `60` |
| `NEXT_PUBLIC_CONTACT_EMAIL` | contact affiché dans les mentions légales | — |

`ANTHROPIC_MODEL` n'est plus lu.

## Remboursements, litiges, dépense
- Un remboursement, même partiel, ferme l'accès et arrête l'abonnement. Pour un geste commercial qui garde l'accès : dans Stripe, ajouter d'abord au paiement la métadonnée `garder_acces` = `1`, puis rembourser une partie.
- Une contestation suspend l'accès et arrête l'abonnement ; gagnée, elle rouvre le pack. Une simple demande de renseignements (`warning_…`) ne ferme rien.
- Incidents à regarder (paiement en double, abonnement sans compte, palier de dépense) : table `alertes`, une ligne par jour et par incident, gardée 12 mois.
  Chaque matin, `.github/workflows/surveillance.yml` lit `/api/sante` (le nombre d'alertes des dernières 48 heures, sans détail) et échoue s'il y en a, ou si le site ou la base ne répond pas : GitHub prévient alors par email. Après 60 jours sans activité dans le dépôt, GitHub suspend cette tâche : la réactiver dans l'onglet Actions.
- Avant la vente réelle : dans Stripe, Paramètres > Emails clients, activer l'envoi des reçus pour les paiements réussis (abonnements ; le pack le demande déjà dans le code).
- Dépense par jour : table `depenses_ia` (en millionièmes de dollar ; `micros_gratuit` : part des comptes gratuits et invités, comprise dans `micros`). Le site n'a pas de limite mensuelle : c'est celle de la console Anthropic, qui arrête Socrate pour tout le monde.
- Exempter une adresse de la règle « une offre gratuite par adresse » (comptes d'essai) : `insert into adresses_exemptees select empreinte_adresse('adresse') on conflict do nothing;`

## Réglages Supabase (hors du code)
Authentication > URL Configuration : Site URL = l'adresse du site, sans chemin. Modèles d'email, sans quoi le lien ne marche que dans le navigateur d'origine :
- Confirm signup : `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`
- Reset password : `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery`

## Banc de simulation
```
npm run sim -- --dry                                # chaîne complète, sans clé ni coût
ANTHROPIC_API_KEY=… npm run sim -- --runs 1 --conc 4   # pilote : 18 profils
```
Rapport et exports dans `sim-results/` (ignoré par git) : rapport, attributions d'auteurs (CSV),
plans Haiku 5.5 / Sonnet 5.5 côte à côte, séances à noter et gabarit de notes pour calibrer le juge
(`--agree notes.json --from résultats.json`). `--rejudge` relance seulement le juge.

## Comptes effacés automatiquement
Chaque nuit (`purger_comptes`, migration 0012) : les invités 30 jours après la fin de leur accès, les autres après deux ans sans activité.
Voir qui serait effacé : `select * from comptes_a_effacer()`. Protéger un compte d'essai : `insert into comptes_proteges values ('<id du compte>')`.
Aucun email ne prévient l'élève avant l'effacement : à ajouter avec un vrai service d'envoi, avant que le premier compte atteigne deux ans.
