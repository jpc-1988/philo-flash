-- La dépense des comptes gratuits et invités, comptée à part : elle seule peut mettre en pause les nouveaux dilemmes gratuits (lib/depenses.ts).
-- À appliquer AVANT de mettre le code en ligne : le code d'avant fonctionne avec cette base (p_gratuit a un défaut, « jour » et « mois » restent), l'inverse n'est pas vrai.
alter table public.depenses_ia add column if not exists micros_gratuit bigint not null default 0; -- comprise dans micros

-- Rend les totaux du jour après l'ajout : le serveur voit ainsi, une seule fois même si deux réponses arrivent ensemble, qu'un seuil vient d'être franchi.
drop function if exists public.noter_depense(bigint);
create or replace function public.noter_depense(p_micros bigint, p_gratuit boolean default false) returns jsonb language sql security definer
set search_path to 'public', 'pg_temp'
as $$
  insert into depenses_ia (jour, micros, micros_gratuit) values (jour_paris(), greatest(p_micros, 0), case when p_gratuit then greatest(p_micros, 0) else 0 end)
  on conflict (jour) do update set micros = depenses_ia.micros + excluded.micros, micros_gratuit = depenses_ia.micros_gratuit + excluded.micros_gratuit
  returning jsonb_build_object('jour', micros, 'gratuit', micros_gratuit)
$$;

create or replace function public.depenses() returns jsonb language sql stable security definer
set search_path to 'public', 'pg_temp'
as $$
  select jsonb_build_object(
    'jour', coalesce(sum(micros) filter (where jour = jour_paris()), 0),
    'gratuit', coalesce(sum(micros_gratuit) filter (where jour = jour_paris()), 0),
    'mois', coalesce(sum(micros), 0))
  from depenses_ia where jour >= date_trunc('month', jour_paris())::date
$$;
revoke execute on function public.noter_depense(bigint, boolean), public.depenses() from public, anon, authenticated;
grant execute on function public.noter_depense(bigint, boolean), public.depenses() to service_role;
