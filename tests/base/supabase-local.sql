-- Le minimum de Supabase nécessaire pour jouer les migrations sur un Postgres nu : rôles, table auth.users, auth.uid(), auth.jwt().
do $$ begin create role anon; create role authenticated; create role service_role bypassrls; exception when duplicate_object then null; end $$; -- les rôles sont communs à tout le serveur
create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt() ->> 'sub')::uuid $$;
grant usage on schema auth, public to anon, authenticated, service_role;
grant execute on all functions in schema auth to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
