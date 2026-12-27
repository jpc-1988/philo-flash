-- Effacement automatique des comptes qui ne servent plus. Compatible avec le code en ligne avant et après.
--   invité  : 30 jours après la fin de l'accès (ou après la création, si l'invitation n'a jamais été activée) ;
--   inactif : 2 ans sans aucune activité, comptés au plus tôt à partir de la fin de l'accès payé.
-- Les durées sont annoncées dans app/legal, app/(app)/compte et app/invitation : les changer ensemble.
-- Jamais effacés : un abonnement Stripe encore vivant (la carte serait débitée sans compte), un accès sans date de fin, les comptes protégés,
-- et le compte qui possède un plan montré en exemple aux invités.

create table if not exists public.comptes_proteges (user_id uuid primary key references auth.users(id) on delete cascade); -- comptes d'essai
alter table public.comptes_proteges enable row level security; -- aucune policy : tableau de bord seulement

-- La liste, sans rien effacer : à lire avant de changer la règle.
create or replace function public.comptes_a_effacer() returns table (user_id uuid, motif text) language sql stable security definer
set search_path to 'public', 'pg_temp'
as $$
  select u.id, case when u.is_anonymous then 'invité' else 'inactif' end
  from auth.users u left join subscriptions s on s.user_id = u.id
  where case when u.is_anonymous then greatest(u.created_at, s.current_period_end) < now() - interval '30 days'
    -- La date de connexion ne suffit pas : une session reste ouverte des mois sans nouvelle connexion.
    else greatest(u.created_at, u.last_sign_in_at, s.current_period_end,
      (select max(greatest(a.created_at, a.refreshed_at at time zone 'UTC')) from auth.sessions a where a.user_id = u.id),
      (select max(d.day)::timestamptz from daily_usage d where d.user_id = u.id),
      (select max(p.created_at) from sessions p where p.user_id = u.id)) < now() - interval '2 years' end
    and not (s.stripe_subscription_id is not null and s.status not in ('cancelled', 'rembourse'))
    and not (s.user_id is not null and s.current_period_end is null and s.status in ('active', 'cancelling'))
    and not exists (select 1 from comptes_proteges c where c.user_id = u.id)
    and not exists (select 1 from sessions p join invitations i on p.id = any (i.exemples) where p.user_id = u.id)
$$;

create or replace function public.purger_comptes() returns integer language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $$
declare v_id uuid; n integer := 0;
begin
  for v_id in select c.user_id from comptes_a_effacer() c loop
    begin -- un compte qui résiste n'empêche pas d'effacer les autres
      delete from fiches_philosophes f where f.user_id = v_id;
      delete from sessions p where p.user_id = v_id;
      delete from auth.users u where u.id = v_id; -- le reste suit (on delete cascade)
      n := n + 1;
    exception when others then raise warning 'purger_comptes % : %', v_id, sqlerrm;
    end;
  end loop;
  return n;
end;
$$;
revoke execute on function public.comptes_a_effacer(), public.purger_comptes() from public, anon, authenticated;

-- Tous les jours à 3 h 27 UTC. pg_cron existe chez Supabase, pas sur le Postgres d'essai.
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('purger_comptes', '27 3 * * *', 'select public.purger_comptes()');
  end if;
end $$;
