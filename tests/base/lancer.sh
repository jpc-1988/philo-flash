#!/bin/sh
# Joue toutes les migrations sur une base vide, puis vérifie les règles. PGHOST, PGUSER… désignent un Postgres d'essai, jamais la production.
set -e
cd "$(dirname "$0")/../.."
base="philo_essai_$$"
createdb "$base"
trap 'dropdb "$base"' EXIT
psql -q -v ON_ERROR_STOP=1 -d "$base" -f tests/base/supabase-local.sql
for m in supabase/migrations/*.sql; do PGOPTIONS='-c client_min_messages=warning' psql -q -v ON_ERROR_STOP=1 -d "$base" -f "$m"; done
psql -q -v ON_ERROR_STOP=1 -d "$base" -f tests/base/regles.sql -o /dev/null

# Ouvertures simultanées : deux onglets du même élève (deux dilemmes), puis quatre invités pour un plafond d'une séance par jour.
psql -q -d "$base" -c "truncate auth.users cascade; insert into invitations (code, max_seances_jour) values ('un', 1);
insert into auth.users (id) select ('00000000-0000-0000-0000-00000000000' || n)::uuid from generate_series(1, 5) n;
insert into invites (user_id, code) select id, 'un' from auth.users where id::text not like '%1';
insert into subscriptions (user_id, status, plan) select user_id, 'active', 'invite' from invites;"
ouvrir() { psql -q -d "$base" -o /dev/null -c "select set_config('request.jwt.claims', '{\"sub\":\"00000000-0000-0000-0000-00000000000$1\"}', false)" -c "set role authenticated" -c "begin; select ouvrir_seance($2, 3, true); select pg_sleep(0.5); commit"; }
ouvrir 1 101 & ouvrir 1 102 & ouvrir 2 101 & ouvrir 3 101 & ouvrir 4 101 & ouvrir 5 101 & wait
compte=$(psql -At -d "$base" -c "select count(*) filter (where user_id::text like '%1') || ' ' || count(*) filter (where user_id::text not like '%1') from seances_jour")
[ "$compte" = "1 1" ] || { echo "ouvertures simultanées : élève et invités « $compte », attendu « 1 1 »" >&2; exit 1; }
echo "ok : ouvertures simultanées"

# Quatre comptes de la même adresse, à qui il reste un seul dilemme gratuit, ouvrent en même temps.
psql -q -d "$base" -c "truncate auth.users cascade; insert into auth.users (id, email) select ('00000000-0000-0000-0000-00000000000' || n)::uuid, 'eleve+' || n || '@exemple.fr' from generate_series(1, 4) n;
insert into gratuites_par_adresse (empreinte, nombre) values (empreinte_adresse('eleve@exemple.fr'), 2);"
ouvrir 1 101 & ouvrir 2 101 & ouvrir 3 101 & ouvrir 4 101 & wait
compte=$(psql -At -d "$base" -c "select count(*) from seances_jour")
[ "$compte" = "1" ] || { echo "même adresse, ouvertures simultanées : $compte séances, attendu 1" >&2; exit 1; }
echo "ok : ouvertures simultanées, même adresse"
