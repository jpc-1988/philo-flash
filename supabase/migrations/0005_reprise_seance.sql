-- Reprise d'une séance interrompue : la séance en cours (jeton signé, qui contient la conversation) est gardée
-- le temps qu'elle s'achève, puis effacée quand le plan est produit. Une seule séance en cours par élève.
create table if not exists public.seances_en_cours (
  user_id uuid primary key references auth.users(id) on delete cascade,
  dilemme_id integer not null,
  jour date not null,
  jeton text not null,
  updated_at timestamptz not null default now()
);
alter table public.seances_en_cours enable row level security;
drop policy if exists "Own seance en cours: select" on public.seances_en_cours;
drop policy if exists "Own seance en cours: insert" on public.seances_en_cours;
drop policy if exists "Own seance en cours: update" on public.seances_en_cours;
drop policy if exists "Own seance en cours: delete" on public.seances_en_cours;
create policy "Own seance en cours: select" on public.seances_en_cours for select using (auth.uid() = user_id);
create policy "Own seance en cours: insert" on public.seances_en_cours for insert with check (auth.uid() = user_id);
create policy "Own seance en cours: update" on public.seances_en_cours for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Own seance en cours: delete" on public.seances_en_cours for delete using (auth.uid() = user_id);
