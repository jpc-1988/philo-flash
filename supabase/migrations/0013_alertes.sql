-- Alertes qui restent lisibles, et une dernière garde avant d'effacer un compte. Compatible avec le code en ligne avant et après.

-- 1. Les incidents à regarder (paiement en double, plafond de dépense atteint…). Les journaux de Vercel les perdent vite avec l'offre gratuite.
--    Une ligne par jour et par incident ; « ref » est un identifiant Stripe ou le nom du plafond, jamais une adresse ni un message d'élève.
create table if not exists public.alertes (
  jour date not null default public.jour_paris(),
  code text not null,
  ref text not null default '',
  nombre integer not null default 1,
  derniere timestamptz not null default now(),
  primary key (jour, code, ref)
);
alter table public.alertes enable row level security; -- aucune policy : tableau de bord et serveur seulement

create or replace function public.noter_alerte(p_code text, p_ref text) returns void language sql security definer
set search_path to 'public', 'pg_temp'
as $$
  insert into alertes (code, ref) values (left(p_code, 200), left(coalesce(p_ref, ''), 200))
  on conflict (jour, code, ref) do update set nombre = alertes.nombre + 1, derniere = now()
$$;
revoke execute on function public.noter_alerte(text, text) from public, anon, authenticated;
grant execute on function public.noter_alerte(text, text) to service_role;

-- 2. Un compte dont l'abonnement Stripe est encore vivant ne s'efface pas : la page Compte arrête l'abonnement d'abord, mais la fonction est
--    appelable directement, et la carte aurait continué d'être débitée jusqu'à l'avis suivant de Stripe. Identique à 0004 par ailleurs.
create or replace function public.supprimer_mon_compte()
returns void language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'Unauthorized'; end if;
  if exists (select 1 from subscriptions where user_id = v_user and stripe_subscription_id is not null and status in ('active', 'cancelling', 'impaye')) then
    raise exception 'Abonnement en cours : à arrêter avant de supprimer le compte';
  end if;
  delete from fiches_philosophes where user_id = v_user;
  delete from sessions where user_id = v_user;
  delete from subscriptions where user_id = v_user;
  delete from total_conversations where user_id = v_user;
  delete from daily_usage where user_id = v_user;
  delete from seances_jour where user_id = v_user;
  delete from auth.users where id = v_user;
end;
$$;
