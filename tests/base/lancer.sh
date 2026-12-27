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
