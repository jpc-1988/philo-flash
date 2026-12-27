-- Durcissement : ce que le navigateur pouvait demander directement à la base, sans passer par le site.
-- La clé publique Supabase est visible dans la page : toute fonction ouverte à « anon » ou « authenticated » est appelable par n'importe qui.
-- Compatible avec le code en ligne avant et après la mise à jour : aucune signature ne change.

-- 1. Reste de l'ancienne démo sans compte, retirée du site : appelable sans connexion, avec un plafond choisi par l'appelant,
--    donc capable de remplir la base. La table ne contient que des compteurs par empreinte d'adresse IP.
drop function if exists public.consommer_demo(text, integer, integer);
drop table if exists public.demo_usage;

-- 2. Achat simulé : ouvrait un accès payant à tout élève connecté qui appelait la fonction. Le parcours Stripe (mode test) l'a remplacé.
--    resilier_demo reste ouverte : elle ne fait qu'arrêter sa propre formule simulée.
--    Pour retrouver l'achat simulé sur une copie locale sans clé Stripe : grant execute … to authenticated.
revoke execute on function public.activer_acces_demo(text) from public, anon, authenticated;

-- 3. Anciennes écritures directes, inutilisées depuis enregistrer_seance (migration 0004).
revoke execute on function public.upsert_session(uuid,text,text,date,jsonb,text,text,text,text,text) from public, anon, authenticated;
revoke execute on function public.increment_conversations(uuid) from public, anon, authenticated;
drop policy if exists "Users can insert their own sessions" on public.sessions;
drop policy if exists "Users can insert their own fiches" on public.fiches_philosophes;

-- 4. Le nombre de dilemmes gratuits était celui que l'appelant annonçait (p_gratuites) : la base le plafonne désormais.
--    Pour offrir plus de dilemmes gratuits, changer ce nombre ET la variable FREE_DILEMMAS (lib/offres.ts).
create or replace function public.gratuites_max() returns integer language sql immutable
set search_path to 'public', 'pg_temp'
as $$ select 3 $$;

create or replace function public.jour_paris() returns date language sql stable
set search_path to 'public', 'pg_temp'
as $$ select (now() at time zone 'Europe/Paris')::date $$;

-- Identique à la version de 0007, sauf le plafond ci-dessus et le verrou : deux ouvertures simultanées (deux onglets)
-- passaient chacune le contrôle avant que l'autre soit enregistrée.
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
    if not acces_actif() and (select count(*) from seances_jour where user_id = auth.uid()) >= least(p_gratuites, gratuites_max()) then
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

-- Même plafond pour l'affichage. Identique à 0007 par ailleurs.
create or replace function public.etat_acces(p_gratuites integer)
returns jsonb language sql stable security definer
set search_path to 'public', 'pg_temp'
as $$
  select jsonb_build_object(
    'acces', acces_actif(),
    'invite', exists (select 1 from invites where user_id = auth.uid()),
    'gratuites_restantes', greatest(0, least(p_gratuites, gratuites_max()) - (select count(*) from seances_jour where user_id = auth.uid())),
    'aujourdhui', coalesce(
      (select jsonb_build_object('dilemme_id', dilemme_id, 'terminee', false) from seances_jour where user_id = auth.uid() and not terminee order by jour desc limit 1),
      (select jsonb_build_object('dilemme_id', dilemme_id, 'terminee', true) from seances_jour
        where user_id = auth.uid() and terminee and terminee_le = jour_paris()
          and not exists (select 1 from invites where user_id = auth.uid()) limit 1)),
    'faits', coalesce((select jsonb_agg(dilemme_id) from seances_jour where user_id = auth.uid() and terminee), '[]'::jsonb),
    'formule', (select jsonb_build_object('plan', plan, 'status', status, 'fin', current_period_end) from subscriptions where user_id = auth.uid())
  )
$$;

-- 5. Plafonds des invités : sans verrou, des ouvertures simultanées passaient toutes le contrôle. Identique à 0007 par ailleurs.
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
  perform pg_advisory_xact_lock(hashtextextended('plafond_invites', 0));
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

-- 6. Plans : la fonction reste appelable directement par l'élève, pour lui seul. Elle exige désormais une séance ouverte et borne la taille,
--    sinon un compte pouvait remplir la base. Identique à 0006 par ailleurs.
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
  return v_id;
end;
$$;

-- Une séance de 40 messages de 2 000 caractères tient dans 400 000 caractères une fois signée.
alter table public.seances_en_cours drop constraint if exists seances_en_cours_taille;
alter table public.seances_en_cours add constraint seances_en_cours_taille check (length(jeton) <= 400000);

-- 7. Index des clés étrangères (lecture des archives, suppression d'un compte).
create index if not exists sessions_user_id_idx on public.sessions (user_id);
create index if not exists fiches_philosophes_user_id_idx on public.fiches_philosophes (user_id);
create index if not exists fiches_philosophes_session_id_idx on public.fiches_philosophes (session_id);
