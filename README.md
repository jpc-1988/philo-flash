# Philo Flash
Tuteur socratique IA pour la préparation de l'épreuve de philosophie du bac (terminale).

Stack : Next.js (App Router) + Supabase + API Anthropic, déployé sur Vercel.
Schéma de base de données : `supabase/migrations/`.

## Socrate v3
Spécification : `docs/specification-socrate-v3.md`. Le code pilote le dialogue (`lib/socrate/`) :
classification de chaque message de l'élève, carte du geste ou de l'échelon d'aide remise à Socrate,
contrôles de chaque réponse avec une régénération, textes fixes pour l'ouverture, les rappels, la métacognition,
la clôture et la détresse. Les textes à rédiger par JP sont marqués `PROVISOIRE_JP`
(`lib/socrate/textes.ts`, `data/derniers-recours.json`).

## Variables d'environnement (Vercel)
| Variable | Rôle | Défaut |
|---|---|---|
| `ANTHROPIC_API_KEY` | clé API | — |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase | — |
| `STRIPE_SECRET_KEY` | clé secrète Stripe. Absente : achat simulé. Clé de test : vrai parcours Stripe sans débit. Clé réelle refusée tant que `PAIEMENT_REEL` vaut `false` (`lib/offres.ts`) | — |
| `STRIPE_WEBHOOK_SECRET` | secret de signature du webhook `/api/paiement/webhook` (événements `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `customer.subscription.updated`, `customer.subscription.deleted`) | — |
| `SUPABASE_SERVICE_ROLE_KEY` | clé de service Supabase, utilisée seulement par le webhook et la résiliation pour écrire `subscriptions` | — |
| `STRIPE_MANAGED_PAYMENTS` | `1` : Stripe vend comme marchand officiel (à activer d'abord dans son tableau de bord) | désactivé |
| `STRIPE_TAX_CODE` | code fiscal du produit | `txcd_10105001` |
| `SOCRATE_STATE_SECRET` | signe l'état de séance (recommandé ; sinon dérivé de la clé API) | — |
| `SOCRATE_MODEL`, `SOCRATE_EFFORT` | modèle et effort de Socrate | `claude-haiku-5-5`, `medium` |
| `CLASSIFIER_MODEL`, `CLASSIFIER_EFFORT` | classifieur des messages de l'élève | `claude-haiku-5-5`, `low` |
| `PLAN_MODEL`, `PLAN_EFFORT` | plan final | `claude-haiku-5-5`, `medium` |
| `DAILY_MESSAGE_LIMIT` | messages élève par compte et par jour | `40` |
| `NEXT_PUBLIC_CONTACT_EMAIL` | contact affiché dans les mentions légales | — |

`ANTHROPIC_MODEL` n'est plus lu.

## Banc de simulation
```
npm run sim -- --dry                                # chaîne complète, sans clé ni coût
ANTHROPIC_API_KEY=… npm run sim -- --runs 1 --conc 4   # pilote : 18 profils
npm run sim -- --ecarts --seances 20 --budget 10     # Socrate v4 : écarts comptés par type, dépense plafonnée (--dry pour un essai à blanc)
```
La série `--ecarts` part seule à l'ouverture d'une pull request qui change les consignes de Socrate ; l'étiquette `sim-socrate` la relance (`.github/workflows/simulation-socrate.yml`).

Rapport et exports dans `sim-results/` (ignoré par git) : rapport, attributions d'auteurs (CSV),
plans Haiku 5.5 / Sonnet 5.5 côte à côte, séances à noter et gabarit de notes pour calibrer le juge
(`--agree notes.json --from résultats.json`). `--rejudge` relance seulement le juge.
