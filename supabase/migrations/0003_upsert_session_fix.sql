create or replace function public.upsert_session(
  p_user_id uuid, p_notion text, p_dilemme text, p_date date,
  p_plan_dissertation jsonb, p_exigence_bac text,
  p_pensee_avant text default null, p_pensee_apres text default null,
  p_point_fort text default null, p_point_a_travailler text default null)
returns uuid language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $$
declare v_new_id uuid;
begin
  if auth.uid() is distinct from p_user_id then raise exception 'Unauthorized'; end if;
  delete from fiches_philosophes where session_id in (select id from sessions where user_id = p_user_id and notion = p_notion);
  delete from sessions where user_id = p_user_id and notion = p_notion;
  insert into sessions (user_id, notion, dilemme, date, plan_dissertation, exigence_bac, pensee_avant, pensee_apres, point_fort, point_a_travailler)
  values (p_user_id, p_notion, p_dilemme, p_date, p_plan_dissertation, p_exigence_bac, p_pensee_avant, p_pensee_apres, p_point_fort, p_point_a_travailler)
  returning id into v_new_id;
  return v_new_id;
end;
$$;
