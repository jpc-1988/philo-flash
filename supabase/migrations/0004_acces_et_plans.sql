-- Accès (3 dilemmes gratuits, puis abonnement ou pack), un dilemme par jour, sauvegarde des plans côté serveur,
-- suppression d'un plan et du compte. Migration additive : rien de ce qui existe n'est supprimé ni renommé.

alter table public.sessions add column if not exists declic text;
alter table public.sessions add column if not exists dilemme_id integer;

-- Une ligne par élève et par jour (jour de Paris) : le dilemme commencé ce jour-là.
create table if not exists public.seances_jour (
  user_id uuid not null references auth.users(id) on delete cascade,
  jour date not null,
  dilemme_id integer not null,
  terminee boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (user_id, jour)
);
alter table public.seances_jour enable row level security;
drop policy if exists "Users can read own seances_jour" on public.seances_jour;
create policy "Users can read own seances_jour" on public.seances_jour for select using (auth.uid() = user_id);

create or replace function public.jour_paris() returns date language sql stable
as $$ select (now() at time zone 'Europe/Paris')::date $$;

-- Accès payant en cours : abonnement actif (ou résilié mais période payée non terminée) ou pack non expiré.
-- subscriptions.plan : 'mensuel' ou 'pack' ; current_period_end : fin de la période payée ou du pack.
create or replace function public.acces_actif() returns boolean language sql stable security definer
set search_path to 'public', 'pg_temp'
as $$
  select exists (
    select 1 from subscriptions
    where user_id = auth.uid() and status in ('active', 'cancelling')
      and (current_period_end is null or current_period_end > now())
  )
$$;

-- Peut-on ouvrir (ou poursuivre) une séance sur ce dilemme aujourd'hui ?
-- 'ok' | 'deja_fait' (dilemme du jour terminé) | 'limite_jour' (un autre dilemme commencé aujourd'hui) | 'paiement'.
-- p_consommer = true au premier message de l'élève : la séance compte à partir de là, pas à l'affichage de la question.
create or replace function public.ouvrir_seance(p_dilemme_id integer, p_gratuites integer, p_consommer boolean)
returns text language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $$
declare v_jour date := jour_paris(); v_ligne seances_jour%rowtype;
begin
  if auth.uid() is null then raise exception 'Unauthorized'; end if;
  select * into v_ligne from seances_jour where user_id = auth.uid() and jour = v_jour;
  if found then
    if v_ligne.terminee then return 'deja_fait'; end if;
    return case when v_ligne.dilemme_id = p_dilemme_id then 'ok' else 'limite_jour' end;
  end if;
  if not acces_actif() and (select count(*) from seances_jour where user_id = auth.uid()) >= p_gratuites then
    return 'paiement';
  end if;
  if p_consommer then
    insert into seances_jour (user_id, jour, dilemme_id) values (auth.uid(), v_jour, p_dilemme_id)
    on conflict (user_id, jour) do nothing;
  end if;
  return 'ok';
end;
$$;

-- État affiché sur l'accueil et le compte.
create or replace function public.etat_acces(p_gratuites integer)
returns jsonb language sql stable security definer
set search_path to 'public', 'pg_temp'
as $$
  select jsonb_build_object(
    'acces', acces_actif(),
    'gratuites_restantes', greatest(0, p_gratuites - (select count(*) from seances_jour where user_id = auth.uid())),
    'aujourdhui', (select jsonb_build_object('dilemme_id', dilemme_id, 'terminee', terminee) from seances_jour where user_id = auth.uid() and jour = jour_paris()),
    'formule', (select jsonb_build_object('plan', plan, 'status', status, 'fin', current_period_end) from subscriptions where user_id = auth.uid())
  )
$$;

-- Sauvegarde atomique du plan et des fiches. Un plan par élève et par dilemme (le plus récent remplace l'ancien) :
-- l'ancienne fonction upsert_session écrasait tous les plans de la même notion, donc perdait des plans.
create or replace function public.enregistrer_seance(
  p_dilemme_id integer, p_notion text, p_dilemme text, p_plan jsonb, p_exigence_bac text,
  p_pensee_avant text, p_pensee_apres text, p_declic text, p_point_fort text, p_point_a_travailler text, p_fiches jsonb)
returns uuid language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $$
declare v_id uuid; v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'Unauthorized'; end if;
  delete from fiches_philosophes where session_id in (select id from sessions where user_id = v_user and dilemme = p_dilemme);
  delete from sessions where user_id = v_user and dilemme = p_dilemme;
  insert into sessions (user_id, notion, dilemme, dilemme_id, date, plan_dissertation, exigence_bac, pensee_avant, pensee_apres, declic, point_fort, point_a_travailler)
  values (v_user, p_notion, p_dilemme, p_dilemme_id, jour_paris(), p_plan, p_exigence_bac, p_pensee_avant, p_pensee_apres, p_declic, p_point_fort, p_point_a_travailler)
  returning id into v_id;
  insert into fiches_philosophes (user_id, session_id, notion, dilemme, nom, contextualisation, these_dans_discussion, comment_utiliser)
  select v_user, v_id, p_notion, p_dilemme, f->>'nom', f->>'contextualisation', f->>'these_dans_discussion', f->>'comment_utiliser'
  from jsonb_array_elements(coalesce(p_fiches, '[]'::jsonb)) f;
  update seances_jour set terminee = true where user_id = v_user and jour = jour_paris() and dilemme_id = p_dilemme_id;
  return v_id;
end;
$$;

create or replace function public.supprimer_seance(p_id uuid)
returns void language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  if auth.uid() is null then raise exception 'Unauthorized'; end if;
  delete from fiches_philosophes where session_id = p_id and user_id = auth.uid();
  delete from sessions where id = p_id and user_id = auth.uid();
end;
$$;

-- Droit à l'effacement : supprime toutes les données de l'élève puis son compte.
create or replace function public.supprimer_mon_compte()
returns void language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'Unauthorized'; end if;
  delete from fiches_philosophes where user_id = v_user;
  delete from sessions where user_id = v_user;
  delete from subscriptions where user_id = v_user;
  delete from total_conversations where user_id = v_user;
  delete from daily_usage where user_id = v_user;
  delete from seances_jour where user_id = v_user;
  delete from auth.users where id = v_user;
end;
$$;

revoke execute on function public.acces_actif() from public, anon;
revoke execute on function public.ouvrir_seance(integer, integer, boolean) from public, anon;
revoke execute on function public.etat_acces(integer) from public, anon;
revoke execute on function public.enregistrer_seance(integer, text, text, jsonb, text, text, text, text, text, text, jsonb) from public, anon;
revoke execute on function public.supprimer_seance(uuid) from public, anon;
revoke execute on function public.supprimer_mon_compte() from public, anon;
grant execute on function public.acces_actif() to authenticated;
grant execute on function public.ouvrir_seance(integer, integer, boolean) to authenticated;
grant execute on function public.etat_acces(integer) to authenticated;
grant execute on function public.enregistrer_seance(integer, text, text, jsonb, text, text, text, text, text, text, jsonb) to authenticated;
grant execute on function public.supprimer_seance(uuid) to authenticated;
grant execute on function public.supprimer_mon_compte() to authenticated;

-- ───────── Paiement en MODE TEST (portfolio) ─────────
-- Tant qu'aucun prestataire de paiement réel n'est branché, ces deux fonctions simulent l'achat et la résiliation.
-- AVANT TOUTE VENTE RÉELLE : supprimer activer_acces_demo et resilier_demo (drop function) et faire écrire
-- la table subscriptions par le webhook du prestataire uniquement.
create or replace function public.activer_acces_demo(p_plan text)
returns void language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $$
declare v_fin timestamptz; v_annee integer := extract(year from now())::integer;
begin
  if auth.uid() is null then raise exception 'Unauthorized'; end if;
  if p_plan = 'mensuel' then v_fin := now() + interval '1 month';
  elsif p_plan = 'pack' then -- jusqu'au 15 juillet de l'année scolaire en cours
    v_fin := make_timestamptz(v_annee, 7, 15, 23, 59, 59, 'Europe/Paris');
    if v_fin < now() then v_fin := make_timestamptz(v_annee + 1, 7, 15, 23, 59, 59, 'Europe/Paris'); end if;
  else raise exception 'Formule inconnue';
  end if;
  insert into subscriptions (user_id, status, plan, current_period_end) values (auth.uid(), 'active', p_plan, v_fin)
  on conflict (user_id) do update set status = 'active', plan = excluded.plan, current_period_end = excluded.current_period_end;
end;
$$;

-- Résiliation en un clic : l'accès reste ouvert jusqu'à la fin de la période payée.
create or replace function public.resilier_demo()
returns void language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  if auth.uid() is null then raise exception 'Unauthorized'; end if;
  update subscriptions set status = 'cancelling' where user_id = auth.uid() and status = 'active' and plan = 'mensuel';
end;
$$;
revoke execute on function public.activer_acces_demo(text) from public, anon;
revoke execute on function public.resilier_demo() from public, anon;
grant execute on function public.activer_acces_demo(text) to authenticated;
grant execute on function public.resilier_demo() to authenticated;

-- ───────── Démo ouverte sans compte ─────────
-- Compteur par visiteur (clé = empreinte de l'adresse IP calculée par le serveur) et plafond global par jour.
create table if not exists public.demo_usage (
  cle text not null,
  jour date not null,
  messages integer not null default 0,
  primary key (cle, jour)
);
alter table public.demo_usage enable row level security; -- aucune policy : accès par la fonction ci-dessous seulement

-- 'ok' | 'limite' (ce visiteur a épuisé ses messages du jour) | 'complet' (plafond de visiteurs du jour atteint)
create or replace function public.consommer_demo(p_cle text, p_max_messages integer, p_max_visiteurs integer)
returns text language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $$
declare v_jour date := jour_paris(); v_n integer;
begin
  if p_cle is null or length(p_cle) <> 64 then raise exception 'Requête invalide'; end if;
  select messages into v_n from demo_usage where cle = p_cle and jour = v_jour;
  if not found then
    if (select count(*) from demo_usage where jour = v_jour) >= p_max_visiteurs then return 'complet'; end if;
    insert into demo_usage (cle, jour, messages) values (p_cle, v_jour, 1) on conflict (cle, jour) do update set messages = demo_usage.messages + 1;
    return 'ok';
  end if;
  if v_n >= p_max_messages then return 'limite'; end if;
  update demo_usage set messages = messages + 1 where cle = p_cle and jour = v_jour;
  return 'ok';
end;
$$;
grant execute on function public.consommer_demo(text, integer, integer) to anon, authenticated;
