-- Comptage des dilemmes gratuits et des messages, et deux règles d'abonnement. Compatible avec le code en ligne avant et après : aucune signature ne change.

-- 1. Un dilemme fait avec une formule payée ne compte plus dans les trois dilemmes gratuits. Avant, un élève qui payait un mois sans avoir
--    fini son offre gratuite la perdait, et lisait qu'il avait « utilisé ses 3 dilemmes gratuits ».
--    Les lignes déjà là gardent « gratuite » : rien ne dit sous quelle formule elles ont été ouvertes.
alter table public.seances_jour add column if not exists gratuite boolean not null default true;

create or replace function public.gratuites_prises() returns integer language sql stable security definer
set search_path to 'public', 'pg_temp'
as $$
  select greatest((select count(*) from seances_jour where user_id = auth.uid() and gratuite),
    coalesce((select nombre from gratuites_par_adresse where empreinte = empreinte_du_compte()), 0))::integer
$$;

-- Identique à 0009, sauf la colonne « gratuite ».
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
    insert into seances_jour (user_id, jour, dilemme_id, gratuite) values (auth.uid(), v_jour, p_dilemme_id, not acces_actif())
    on conflict (user_id, dilemme_id) do nothing;
  end if;
  return 'ok';
end;
$$;

-- Identique à 0009, sauf « and gratuite » dans 'adresse_deja_servie'.
create or replace function public.etat_acces(p_gratuites integer)
returns jsonb language sql stable security definer
set search_path to 'public', 'pg_temp'
as $$
  select jsonb_build_object(
    'acces', acces_actif(),
    'invite', exists (select 1 from invites where user_id = auth.uid()),
    'gratuites_restantes', greatest(0, least(p_gratuites, gratuites_max()) - gratuites_prises()),
    'adresse_deja_servie', gratuites_prises() >= least(p_gratuites, gratuites_max())
      and (select count(*) from seances_jour where user_id = auth.uid() and gratuite) < least(p_gratuites, gratuites_max()),
    'aujourdhui', coalesce(
      (select jsonb_build_object('dilemme_id', dilemme_id, 'terminee', false) from seances_jour where user_id = auth.uid() and not terminee order by jour desc limit 1),
      (select jsonb_build_object('dilemme_id', dilemme_id, 'terminee', true) from seances_jour
        where user_id = auth.uid() and terminee and terminee_le = jour_paris()
          and not exists (select 1 from invites where user_id = auth.uid()) limit 1)),
    'faits', coalesce((select jsonb_agg(dilemme_id) from seances_jour where user_id = auth.uid() and terminee), '[]'::jsonb),
    'formule', (select jsonb_build_object('plan', plan, 'status', status, 'fin', current_period_end) from subscriptions where user_id = auth.uid())
  )
$$;

-- 2. Le compte quotidien de messages repartait à minuit UTC (1 h ou 2 h à Paris), alors que le site dit « Reviens demain ». Identique à 0002 par ailleurs.
create or replace function public.consume_message(p_limit integer)
returns boolean language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $$
declare v_count integer;
begin
  if auth.uid() is null then raise exception 'Unauthorized'; end if;
  insert into daily_usage (user_id, day, count) values (auth.uid(), jour_paris(), 1)
  on conflict (user_id, day) do update set count = daily_usage.count + 1
    where daily_usage.count < p_limit
  returning count into v_count;
  return v_count is not null;
end;
$$;

-- 3. Renouvellement : si l'avis de Stripe a du retard, un abonné à jour ne perd pas son accès (un jour de marge, abonnement mensuel actif seulement).
create or replace function public.acces_actif() returns boolean language sql stable security definer
set search_path to 'public', 'pg_temp'
as $$
  select exists (
    select 1 from subscriptions
    where user_id = auth.uid() and status in ('active', 'cancelling')
      and (current_period_end is null
        or current_period_end + case when plan = 'mensuel' and status = 'active' then interval '1 day' else interval '0' end > now())
  )
$$;

-- 4. resilier_demo ne touche que la formule simulée. Sur un vrai abonnement, elle affichait « résilié » pendant que Stripe continuait de prélever.
create or replace function public.resilier_demo()
returns void language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  if auth.uid() is null then raise exception 'Unauthorized'; end if;
  update subscriptions set status = 'cancelling' where user_id = auth.uid() and status = 'active' and plan = 'mensuel' and stripe_subscription_id is null;
end;
$$;
