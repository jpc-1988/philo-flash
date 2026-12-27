-- Remboursements et litiges, plafond de dépense, une seule offre gratuite par adresse.
-- À appliquer AVANT de mettre le code en ligne : le code d'avant fonctionne avec cette base, l'inverse n'est pas vrai.

-- 1. Le paiement d'un pack, pour fermer l'accès quand CE paiement est remboursé ou contesté (statuts 'rembourse' et 'litige' :
--    acces_actif n'ouvre que pour 'active' et 'cancelling').
alter table public.subscriptions add column if not exists stripe_payment_intent text;
create index if not exists subscriptions_paiement_idx on public.subscriptions (stripe_payment_intent);
create index if not exists subscriptions_abonnement_idx on public.subscriptions (stripe_subscription_id);

-- 2. Dépense chez Anthropic, tous comptes réunis, en millionièmes de dollar, par jour de Paris. Écrite et lue par le serveur seul.
create table if not exists public.depenses_ia (jour date primary key, micros bigint not null default 0);
alter table public.depenses_ia enable row level security; -- aucune policy

create or replace function public.noter_depense(p_micros bigint) returns void language sql security definer
set search_path to 'public', 'pg_temp'
as $$
  insert into depenses_ia (jour, micros) values (jour_paris(), greatest(p_micros, 0))
  on conflict (jour) do update set micros = depenses_ia.micros + excluded.micros
$$;

create or replace function public.depenses() returns jsonb language sql stable security definer
set search_path to 'public', 'pg_temp'
as $$
  select jsonb_build_object(
    'jour', coalesce(sum(micros) filter (where jour = jour_paris()), 0),
    'mois', coalesce(sum(micros), 0))
  from depenses_ia where jour >= date_trunc('month', jour_paris())::date
$$;
revoke execute on function public.noter_depense(bigint), public.depenses() from public, anon, authenticated;
grant execute on function public.noter_depense(bigint), public.depenses() to service_role;

-- 3. Une seule offre gratuite par adresse : « prenom+2@… », et « pre.nom@gmail.com », sont la même boîte que « prenom@… ».
--    On garde une empreinte et un nombre, pas l'adresse, même après la suppression du compte (sinon le recréer rendrait trois dilemmes).
--    Ce que la règle n'arrête pas : une personne qui ouvre une vraie seconde boîte. Le plafond de dépense borne ce cas.
create table if not exists public.gratuites_par_adresse (empreinte text primary key, nombre integer not null, maj timestamptz not null default now());
create table if not exists public.adresses_exemptees (empreinte text primary key); -- comptes d'essai
create table if not exists public.sel_empreintes (seul boolean primary key default true check (seul), sel text not null default gen_random_uuid()::text || gen_random_uuid()::text);
insert into public.sel_empreintes default values on conflict do nothing;
alter table public.gratuites_par_adresse enable row level security; -- aucune policy : par les fonctions seulement
alter table public.adresses_exemptees enable row level security;
alter table public.sel_empreintes enable row level security;

create or replace function public.empreinte_adresse(p_email text) returns text language sql stable security definer
set search_path to 'public', 'pg_temp'
as $$
  select encode(sha256(convert_to((select sel from sel_empreintes) || case when domaine in ('gmail.com', 'googlemail.com') then replace(boite, '.', '') || '@gmail.com' else boite || '@' || domaine end, 'UTF8')), 'hex')
  from (select split_part(split_part(lower(trim(p_email)), '@', 1), '+', 1) as boite, split_part(lower(trim(p_email)), '@', 2) as domaine) a
  where boite <> '' and domaine <> ''
$$;

create or replace function public.empreinte_du_compte() returns text language sql stable security definer
set search_path to 'public', 'pg_temp'
as $$
  select e from (select empreinte_adresse(email) as e from auth.users where id = auth.uid()) x
  where not exists (select 1 from adresses_exemptees where empreinte = e)
$$;

-- Dilemmes gratuits déjà pris : par ce compte, ou par l'ensemble des comptes de cette adresse.
create or replace function public.gratuites_prises() returns integer language sql stable security definer
set search_path to 'public', 'pg_temp'
as $$
  select greatest((select count(*) from seances_jour where user_id = auth.uid()),
    coalesce((select nombre from gratuites_par_adresse where empreinte = empreinte_du_compte()), 0))::integer
$$;
-- Appelées par les fonctions ci-dessous (security definer) : fermées au navigateur, qui pourrait sinon tester des adresses.
revoke execute on function public.empreinte_adresse(text), public.empreinte_du_compte(), public.gratuites_prises() from public, anon, authenticated;

-- Dilemmes déjà pris avant cette règle.
insert into public.gratuites_par_adresse (empreinte, nombre)
select empreinte_adresse(u.email), count(*) from public.seances_jour s join auth.users u on u.id = s.user_id
where empreinte_adresse(u.email) is not null group by 1 on conflict do nothing;

-- Identique à 0008, sauf le compte par adresse.
create or replace function public.ouvrir_seance(p_dilemme_id integer, p_gratuites integer, p_consommer boolean)
returns text language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_jour date := jour_paris(); v_cours seances_jour%rowtype;
  v_code text := (select code from invites where user_id = auth.uid());
  v_adresse text := empreinte_du_compte(); -- null : invité, ou adresse exemptée
  v_anonyme boolean := coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false);
begin
  if auth.uid() is null then raise exception 'Unauthorized'; end if;
  if p_consommer then perform pg_advisory_xact_lock(hashtextextended('ouvrir_seance:' || auth.uid()::text, 0)); end if;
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
    if p_consommer then perform pg_advisory_xact_lock(hashtextextended('plafond_invites', 0)); end if; -- plafond commun à tous les invités
    if not acces_actif() then return 'paiement'; end if; -- invitation expirée
    if (select count(*) from seances_jour s join invites i on i.user_id = s.user_id where s.jour = v_jour)
       >= (select max_seances_jour from invitations where code = v_code) then
      return 'complet';
    end if;
  else
    if exists (select 1 from seances_jour where user_id = auth.uid() and terminee and terminee_le = v_jour) then
      return 'deja_fait';
    end if;
    -- Deux comptes de la même adresse qui ouvrent un dilemme en même temps passent l'un après l'autre.
    if p_consommer and v_adresse is not null then perform pg_advisory_xact_lock(hashtextextended('gratuites:' || v_adresse, 0)); end if;
    if not acces_actif() then
      if gratuites_prises() >= least(p_gratuites, gratuites_max()) then return 'paiement'; end if;
      if p_consommer and v_adresse is not null then
        delete from gratuites_par_adresse where maj < now() - interval '12 months'; -- durée annoncée dans les mentions légales
        insert into gratuites_par_adresse (empreinte, nombre) values (v_adresse, gratuites_prises() + 1)
        on conflict (empreinte) do update set nombre = excluded.nombre, maj = now();
      end if;
    end if;
  end if;
  if p_consommer then
    insert into seances_jour (user_id, jour, dilemme_id) values (auth.uid(), v_jour, p_dilemme_id)
    on conflict (user_id, dilemme_id) do nothing;
  end if;
  return 'ok';
end;
$$;

-- Identique à 0008, sauf le compte par adresse et 'adresse_deja_servie'.
create or replace function public.etat_acces(p_gratuites integer)
returns jsonb language sql stable security definer
set search_path to 'public', 'pg_temp'
as $$
  select jsonb_build_object(
    'acces', acces_actif(),
    'invite', exists (select 1 from invites where user_id = auth.uid()),
    'gratuites_restantes', greatest(0, least(p_gratuites, gratuites_max()) - gratuites_prises()),
    'adresse_deja_servie', gratuites_prises() >= least(p_gratuites, gratuites_max())
      and (select count(*) from seances_jour where user_id = auth.uid()) < least(p_gratuites, gratuites_max()),
    'aujourdhui', coalesce(
      (select jsonb_build_object('dilemme_id', dilemme_id, 'terminee', false) from seances_jour where user_id = auth.uid() and not terminee order by jour desc limit 1),
      (select jsonb_build_object('dilemme_id', dilemme_id, 'terminee', true) from seances_jour
        where user_id = auth.uid() and terminee and terminee_le = jour_paris()
          and not exists (select 1 from invites where user_id = auth.uid()) limit 1)),
    'faits', coalesce((select jsonb_agg(dilemme_id) from seances_jour where user_id = auth.uid() and terminee), '[]'::jsonb),
    'formule', (select jsonb_build_object('plan', plan, 'status', status, 'fin', current_period_end) from subscriptions where user_id = auth.uid())
  )
$$;
