-- Limite quotidienne de messages par compte (protège la clé API) + durcissement de increment_conversations.

create table if not exists public.daily_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null default current_date,
  count integer not null default 0,
  primary key (user_id, day)
);
alter table public.daily_usage enable row level security;
create policy "Users can read own daily usage" on public.daily_usage for select using (auth.uid() = user_id);

-- Incrémente le compteur du jour si la limite n'est pas atteinte. Renvoie false si la limite est atteinte.
create or replace function public.consume_message(p_limit integer)
returns boolean language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $$
declare v_count integer;
begin
  if auth.uid() is null then raise exception 'Unauthorized'; end if;
  insert into daily_usage (user_id, day, count) values (auth.uid(), current_date, 1)
  on conflict (user_id, day) do update set count = daily_usage.count + 1
    where daily_usage.count < p_limit
  returning count into v_count;
  return v_count is not null;
end;
$$;
revoke execute on function public.consume_message(integer) from public, anon;
grant execute on function public.consume_message(integer) to authenticated;

-- Correctif : vérification d'identité + search_path figé.
create or replace function public.increment_conversations(p_user_id uuid)
returns void language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  if auth.uid() is distinct from p_user_id then raise exception 'Unauthorized'; end if;
  insert into total_conversations (user_id, count, updated_at) values (p_user_id, 1, now())
  on conflict (user_id) do update set count = total_conversations.count + 1, updated_at = now();
end;
$$;
revoke execute on function public.increment_conversations(uuid) from public, anon;
grant execute on function public.increment_conversations(uuid) to authenticated;

-- Correctif : upsert_session ne doit pas être appelable sans connexion
-- (auth.uid() null faisait passer la comparaison "!=" sans erreur).
revoke execute on function public.upsert_session(uuid,text,text,date,jsonb,text,text,text,text,text) from public, anon;
grant execute on function public.upsert_session(uuid,text,text,date,jsonb,text,text,text,text,text) to authenticated;
-- La définition corrigée (is distinct from) est dans supabase/migrations/0003_upsert_session_fix.sql
