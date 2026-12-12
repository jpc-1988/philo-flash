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
```
Rapport et exports dans `sim-results/` (ignoré par git) : rapport, attributions d'auteurs (CSV),
plans Haiku 5.5 / Sonnet 5.5 côte à côte, séances à noter et gabarit de notes pour calibrer le juge
(`--agree notes.json --from résultats.json`). `--rejudge` relance seulement le juge.
