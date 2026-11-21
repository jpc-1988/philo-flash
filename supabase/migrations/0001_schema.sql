-- Philo Flash: schéma public exporté depuis Supabase (projet qjemrvpqzuxgjyxmmgac)

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  date date not null,
  dilemme text not null,
  notion text,
  plan_dissertation jsonb,
  exigence_bac text,
  pensee_avant text,
  pensee_apres text,
  point_fort text,
  point_a_travailler text,
  created_at timestamp default now()
);

create table public.fiches_philosophes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  session_id uuid not null references public.sessions(id),
  nom text not null,
  notion text,
  dilemme text,
  contextualisation text,
  these_dans_discussion text,
  comment_utiliser text,
  created_at timestamp default now()
);

create table public.subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  status text default 'free',  -- free / active / cancelling / cancelled
  plan text,
  stripe_customer_id text,
  stripe_subscription_id text,
  current_period_end timestamptz,
  created_at timestamptz default now()
);

create table public.total_conversations (
  user_id uuid primary key references auth.users(id) on delete cascade,
  count integer default 0,
  updated_at timestamptz default now()
);

alter table public.sessions enable row level security;
alter table public.fiches_philosophes enable row level security;
alter table public.subscriptions enable row level security;
alter table public.total_conversations enable row level security;

create policy "Users can insert their own sessions" on public.sessions for insert with check (auth.uid() = user_id);
create policy "Users can read their own sessions" on public.sessions for select using (auth.uid() = user_id);
create policy "Users can insert their own fiches" on public.fiches_philosophes for insert with check (auth.uid() = user_id);
create policy "Users can read their own fiches" on public.fiches_philosophes for select using (auth.uid() = user_id);
create policy "Users can read own subscription" on public.subscriptions for select using (auth.uid() = user_id);
create policy "Users can read own conversation count" on public.total_conversations for select using (auth.uid() = user_id);

create or replace function public.increment_conversations(p_user_id uuid)
returns void language plpgsql security definer
as $$
begin
  insert into total_conversations (user_id, count, updated_at)
  values (p_user_id, 1, now())
  on conflict (user_id) do update
    set count = total_conversations.count + 1,
        updated_at = now();
end;
$$;

create or replace function public.upsert_session(
  p_user_id uuid, p_notion text, p_dilemme text, p_date date,
  p_plan_dissertation jsonb, p_exigence_bac text,
  p_pensee_avant text default null, p_pensee_apres text default null,
  p_point_fort text default null, p_point_a_travailler text default null)
returns uuid language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_new_id uuid;
begin
  if auth.uid() != p_user_id then
    raise exception 'Unauthorized';
  end if;

  delete from fiches_philosophes
  where session_id in (select id from sessions where user_id = p_user_id and notion = p_notion);

  delete from sessions where user_id = p_user_id and notion = p_notion;

  insert into sessions (user_id, notion, dilemme, date, plan_dissertation, exigence_bac,
                        pensee_avant, pensee_apres, point_fort, point_a_travailler)
  values (p_user_id, p_notion, p_dilemme, p_date, p_plan_dissertation, p_exigence_bac,
          p_pensee_avant, p_pensee_apres, p_point_fort, p_point_a_travailler)
  returning id into v_new_id;

  return v_new_id;
end;
$$;
