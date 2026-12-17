-- Accès invité (recruteurs) : un lien d'invitation ouvre un compte de démonstration propre à chaque visiteur,
-- sans email (connexion anonyme Supabase), avec l'équivalent d'une formule payante pendant quelques jours,
-- sans la limite d'un dilemme par jour, et avec deux plafonds globaux pour borner le coût.
-- Prérequis hors SQL : activer « Anonymous sign-ins » dans Supabase (Authentication > Sign In / Providers).

create table if not exists public.invitations (
  code text primary key,
  libelle text,                                   -- à qui le lien a été donné
  actif boolean not null default true,
  jours integer not null default 7,               -- durée de l'accès ouvert par le lien
  max_comptes_jour integer not null default 10,   -- comptes invités créés par jour, tous liens confondus
  max_seances_jour integer not null default 15,   -- séances commencées par jour par l'ensemble des invités
  exemples uuid[] not null default '{}',          -- plans (sessions.id) recopiés dans les archives de l'invité
  created_at timestamptz not null default now()
);
create table if not exists public.invites (
  user_id uuid primary key references auth.users(id) on delete cascade,
  code text not null references public.invitations(code),
  created_at timestamptz not null default now()
);
alter table public.invitations enable row level security; -- aucune policy : lecture et écriture par les fonctions seulement
alter table public.invites enable row level security;

-- Une ligne par dilemme et par élève (au lieu d'une par jour) : la règle « un par jour » est dans ouvrir_seance,
-- ce qui permet de la lever pour les invités. Un dilemme terminé n'est de toute façon jamais reproposé.
alter table public.seances_jour drop constraint if exists seances_jour_pkey;
alter table public.seances_jour add primary key (user_id, dilemme_id);

-- 'ok' | 'invalide' | 'complet' (plafond de comptes du jour) | 'compte' (appelé depuis un vrai compte)
create or replace function public.activer_invitation(p_code text)
returns text language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $$
declare v_user uuid := auth.uid(); v_inv invitations%rowtype; v_ex uuid; v_new uuid;
begin
  if v_user is null then raise exception 'Unauthorized'; end if;
  if exists (select 1 from invites where user_id = v_user) then return 'ok'; end if;
  if not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then return 'compte'; end if;
  select * into v_inv from invitations where code = p_code and actif;
  if not found then return 'invalide'; end if;
  if (select count(*) from invites where (created_at at time zone 'Europe/Paris')::date = jour_paris()) >= v_inv.max_comptes_jour then
    return 'complet';
  end if;
  insert into invites (user_id, code) values (v_user, p_code);
  insert into subscriptions (user_id, status, plan, current_period_end)
  values (v_user, 'active', 'invite', now() + make_interval(days => v_inv.jours))
  on conflict (user_id) do update set status = 'active', plan = 'invite', current_period_end = excluded.current_period_end;
  foreach v_ex in array v_inv.exemples loop
    insert into sessions (user_id, notion, dilemme, dilemme_id, date, plan_dissertation, exigence_bac, pensee_avant, pensee_apres, declic, point_fort, point_a_travailler)
    select v_user, notion, dilemme, dilemme_id, date, plan_dissertation, exigence_bac, pensee_avant, pensee_apres, declic, point_fort, point_a_travailler
    from sessions where id = v_ex returning id into v_new;
    if v_new is not null then
      insert into fiches_philosophes (user_id, session_id, notion, dilemme, nom, contextualisation, these_dans_discussion, comment_utiliser)
      select v_user, v_new, notion, dilemme, nom, contextualisation, these_dans_discussion, comment_utiliser
      from fiches_philosophes where session_id = v_ex;
    end if;
    v_new := null;
  end loop;
  return 'ok';
end;
$$;
revoke execute on function public.activer_invitation(text) from public, anon;
grant execute on function public.activer_invitation(text) to authenticated;

-- 'ok' | 'deja_fait' | 'limite_jour' (un autre dilemme est en cours) | 'paiement' | 'complet' (plafond des invités atteint).
create or replace function public.ouvrir_seance(p_dilemme_id integer, p_gratuites integer, p_consommer boolean)
returns text language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_jour date := jour_paris(); v_cours seances_jour%rowtype;
  v_code text := (select code from invites where user_id = auth.uid());
  v_anonyme boolean := coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false);
begin
  if auth.uid() is null then raise exception 'Unauthorized'; end if;
  select * into v_cours from seances_jour where user_id = auth.uid() and not terminee order by jour desc limit 1;
  if found then
    return case when v_cours.dilemme_id = p_dilemme_id then 'ok' else 'limite_jour' end;
  end if;
  -- Un compte anonyme sans invitation n'ouvre aucune séance : pas de Socrate sans compte ni lien.
  if v_anonyme and v_code is null then return 'paiement'; end if;
  if exists (select 1 from seances_jour where user_id = auth.uid() and dilemme_id = p_dilemme_id and terminee) then
    return 'deja_fait';
  end if;
  if v_code is not null then
    if not acces_actif() then return 'paiement'; end if; -- invitation expirée
    if (select count(*) from seances_jour s join invites i on i.user_id = s.user_id where s.jour = v_jour)
       >= (select max_seances_jour from invitations where code = v_code) then
      return 'complet';
    end if;
  else
    if exists (select 1 from seances_jour where user_id = auth.uid() and terminee and terminee_le = v_jour) then
      return 'deja_fait';
    end if;
    if not acces_actif() and (select count(*) from seances_jour where user_id = auth.uid()) >= p_gratuites then
      return 'paiement';
    end if;
  end if;
  if p_consommer then
    insert into seances_jour (user_id, jour, dilemme_id) values (auth.uid(), v_jour, p_dilemme_id)
    on conflict (user_id, dilemme_id) do nothing;
  end if;
  return 'ok';
end;
$$;

-- Comme avant, plus 'invite'. Pour un invité, un dilemme terminé aujourd'hui ne bloque pas le suivant.
create or replace function public.etat_acces(p_gratuites integer)
returns jsonb language sql stable security definer
set search_path to 'public', 'pg_temp'
as $$
  select jsonb_build_object(
    'acces', acces_actif(),
    'invite', exists (select 1 from invites where user_id = auth.uid()),
    'gratuites_restantes', greatest(0, p_gratuites - (select count(*) from seances_jour where user_id = auth.uid())),
    'aujourdhui', coalesce(
      (select jsonb_build_object('dilemme_id', dilemme_id, 'terminee', false) from seances_jour where user_id = auth.uid() and not terminee order by jour desc limit 1),
      (select jsonb_build_object('dilemme_id', dilemme_id, 'terminee', true) from seances_jour
        where user_id = auth.uid() and terminee and terminee_le = jour_paris()
          and not exists (select 1 from invites where user_id = auth.uid()) limit 1)),
    'faits', coalesce((select jsonb_agg(dilemme_id) from seances_jour where user_id = auth.uid() and terminee), '[]'::jsonb),
    'formule', (select jsonb_build_object('plan', plan, 'status', status, 'fin', current_period_end) from subscriptions where user_id = auth.uid())
  )
$$;
