-- Un dilemme commencé reste le dilemme de l'élève tant qu'il n'est pas terminé (plan produit), même les jours suivants.
-- Un nouveau dilemme n'est proposé que le lendemain du jour où le précédent a été terminé.
-- Migration additive : une colonne en plus, trois fonctions redéfinies.

alter table public.seances_jour add column if not exists terminee_le date;
update public.seances_jour set terminee_le = jour where terminee and terminee_le is null;
-- Séances inachevées sur les anciens dilemmes (ids 1 à 45, retirés du site) : closes, sinon l'élève resterait bloqué dessus.
update public.seances_jour set terminee = true, terminee_le = jour where not terminee and dilemme_id < 101;

-- 'ok' | 'deja_fait' (un dilemme terminé aujourd'hui) | 'limite_jour' (un autre dilemme est en cours) | 'paiement'.
create or replace function public.ouvrir_seance(p_dilemme_id integer, p_gratuites integer, p_consommer boolean)
returns text language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $$
declare v_jour date := jour_paris(); v_cours seances_jour%rowtype;
begin
  if auth.uid() is null then raise exception 'Unauthorized'; end if;
  select * into v_cours from seances_jour where user_id = auth.uid() and not terminee order by jour desc limit 1;
  if found then
    return case when v_cours.dilemme_id = p_dilemme_id then 'ok' else 'limite_jour' end;
  end if;
  if exists (select 1 from seances_jour where user_id = auth.uid() and terminee and terminee_le = v_jour) then
    return 'deja_fait';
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

-- 'aujourdhui' : le dilemme en cours (quel que soit le jour où il a été commencé), sinon celui terminé aujourd'hui.
-- 'faits' : les dilemmes déjà terminés, pour ne pas les proposer une seconde fois.
create or replace function public.etat_acces(p_gratuites integer)
returns jsonb language sql stable security definer
set search_path to 'public', 'pg_temp'
as $$
  select jsonb_build_object(
    'acces', acces_actif(),
    'gratuites_restantes', greatest(0, p_gratuites - (select count(*) from seances_jour where user_id = auth.uid())),
    'aujourdhui', coalesce(
      (select jsonb_build_object('dilemme_id', dilemme_id, 'terminee', false) from seances_jour where user_id = auth.uid() and not terminee order by jour desc limit 1),
      (select jsonb_build_object('dilemme_id', dilemme_id, 'terminee', true) from seances_jour where user_id = auth.uid() and terminee and terminee_le = jour_paris() limit 1)),
    'faits', coalesce((select jsonb_agg(dilemme_id) from seances_jour where user_id = auth.uid() and terminee), '[]'::jsonb),
    'formule', (select jsonb_build_object('plan', plan, 'status', status, 'fin', current_period_end) from subscriptions where user_id = auth.uid())
  )
$$;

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
  -- Le dilemme est terminé le jour où son plan est produit, même s'il a été commencé un autre jour.
  update seances_jour set terminee = true, terminee_le = jour_paris() where user_id = v_user and dilemme_id = p_dilemme_id and not terminee;
  return v_id;
end;
$$;
