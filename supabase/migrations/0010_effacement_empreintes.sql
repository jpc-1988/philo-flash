-- Empreintes d'adresse (0009) : effacées chaque jour au bout de 12 mois, et visibles dans « Télécharger toutes mes données ».
-- 0009 ne les effaçait qu'à l'ouverture d'un dilemme gratuit par un élève : sans élève, elles restaient.
create or replace function public.purger_empreintes() returns void language sql security definer
set search_path to 'public', 'pg_temp'
as $$ delete from gratuites_par_adresse where maj < now() - interval '12 months' $$;
revoke execute on function public.purger_empreintes() from public, anon, authenticated;

-- Tous les jours à 3 h 17 UTC. pg_cron existe chez Supabase, pas sur le Postgres d'essai.
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
    perform cron.schedule('purger_empreintes', '17 3 * * *', 'select public.purger_empreintes()');
  end if;
end $$;

-- Ce qui est gardé sur l'adresse du compte connecté, ou null.
create or replace function public.mon_empreinte() returns jsonb language sql stable security definer
set search_path to 'public', 'pg_temp'
as $$
  select jsonb_build_object('empreinte', empreinte, 'dilemmes_gratuits_commences', nombre, 'dernier_le', maj)
  from gratuites_par_adresse where empreinte = empreinte_du_compte()
$$;
revoke execute on function public.mon_empreinte() from public, anon;
grant execute on function public.mon_empreinte() to authenticated;
