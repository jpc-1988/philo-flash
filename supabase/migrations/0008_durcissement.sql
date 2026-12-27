-- Durcissement : ce que le navigateur pouvait demander directement à la base, sans passer par le site.
-- La clé publique Supabase est visible dans la page : toute fonction ouverte à « anon » ou « authenticated » est appelable par n'importe qui.
-- Compatible avec le code en ligne avant et après la mise à jour : aucune signature ne change.

-- 1. Reste de l'ancienne démo sans compte, retirée du site : appelable sans connexion, avec un plafond choisi par l'appelant,
--    donc capable de remplir la base. La table ne contient que des compteurs par empreinte d'adresse IP.
drop function if exists public.consommer_demo(text, integer, integer);
drop table if exists public.demo_usage;

-- 2. Achat simulé : ouvrait un accès payant à tout élève connecté qui appelait la fonction. Le parcours Stripe (mode test) l'a remplacé.
--    Pour retrouver l'achat simulé sur une copie locale sans clé Stripe : grant execute … to authenticated.
revoke execute on function public.activer_acces_demo(text) from public, anon, authenticated;
revoke execute on function public.resilier_demo() from public, anon, authenticated;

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

-- 5. Index des clés étrangères (lecture des archives, suppression d'un compte).
create index if not exists sessions_user_id_idx on public.sessions (user_id);
create index if not exists fiches_philosophes_user_id_idx on public.fiches_philosophes (user_id);
create index if not exists fiches_philosophes_session_id_idx on public.fiches_philosophes (session_id);
