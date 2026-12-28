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

-- 3. La conversation s'efface dans la même transaction que l'enregistrement du plan : avant, un second appel pouvait échouer et la laisser. Identique à 0008 par ailleurs.
create or replace function public.enregistrer_seance(
  p_dilemme_id integer, p_notion text, p_dilemme text, p_plan jsonb, p_exigence_bac text,
  p_pensee_avant text, p_pensee_apres text, p_declic text, p_point_fort text, p_point_a_travailler text, p_fiches jsonb)
returns uuid language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $$
declare v_id uuid; v_user uuid := auth.uid(); v_terminee boolean;
begin
  if v_user is null then raise exception 'Unauthorized'; end if;
  select terminee into v_terminee from seances_jour where user_id = v_user and dilemme_id = p_dilemme_id for update;
  if not found then raise exception 'Aucune séance ouverte sur ce dilemme'; end if;
  if v_terminee then -- second envoi (deux onglets) : le premier plan reste, sans erreur
    return (select id from sessions where user_id = v_user and dilemme_id = p_dilemme_id order by created_at desc limit 1);
  end if;
  if length(concat(p_notion, p_dilemme, p_plan, p_exigence_bac, p_pensee_avant, p_pensee_apres, p_declic, p_point_fort, p_point_a_travailler, p_fiches)) > 100000 then
    raise exception 'Plan trop long';
  end if;
  delete from fiches_philosophes where session_id in (select id from sessions where user_id = v_user and dilemme = p_dilemme);
  delete from sessions where user_id = v_user and dilemme = p_dilemme;
  insert into sessions (user_id, notion, dilemme, dilemme_id, date, plan_dissertation, exigence_bac, pensee_avant, pensee_apres, declic, point_fort, point_a_travailler)
  values (v_user, p_notion, p_dilemme, p_dilemme_id, jour_paris(), p_plan, p_exigence_bac, p_pensee_avant, p_pensee_apres, p_declic, p_point_fort, p_point_a_travailler)
  returning id into v_id;
  insert into fiches_philosophes (user_id, session_id, notion, dilemme, nom, contextualisation, these_dans_discussion, comment_utiliser)
  select v_user, v_id, p_notion, p_dilemme, f->>'nom', f->>'contextualisation', f->>'these_dans_discussion', f->>'comment_utiliser'
  from jsonb_array_elements(coalesce(p_fiches, '[]'::jsonb)) f;
  -- Le dilemme est terminé le jour où son plan est produit, même s'il a été commencé un autre jour.
  update seances_jour set terminee = true, terminee_le = jour_paris() where user_id = v_user and dilemme_id = p_dilemme_id and not terminee;
  delete from seances_en_cours where user_id = v_user;
  return v_id;
end;
$$;

-- 4. Un compte qui résiste à l'effacement automatique laisse une alerte, et les alertes sont effacées au bout de 12 mois (annoncé dans app/legal). Identique à 0012 par ailleurs.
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
    exception when others then perform noter_alerte('COMPTE NON EFFACÉ par purger_comptes', sqlstate);
    end;
  end loop;
  delete from alertes a where a.jour < jour_paris() - interval '12 months';
  return n;
end;
$$;

-- 5. Le nombre d'alertes des dernières 48 heures, lu chaque matin par .github/workflows/surveillance.yml à travers /api/sante.
create or replace function public.alertes_recentes() returns bigint language sql stable security definer
set search_path to 'public', 'pg_temp'
as $$ select count(*) from alertes where derniere > now() - interval '48 hours' $$;
revoke execute on function public.alertes_recentes() from public, anon, authenticated;
grant execute on function public.alertes_recentes() to service_role;
