-- Règles d'accès vérifiées sur les vraies migrations. Chaque vérification lève une exception si elle échoue.
\set ON_ERROR_STOP on
insert into auth.users (id) values ('00000000-0000-0000-0000-000000000001'), ('00000000-0000-0000-0000-000000000002'), ('00000000-0000-0000-0000-000000000003');
create function pg_temp.verifier(quoi text, obtenu text, attendu text) returns void language plpgsql as $$
begin if obtenu is distinct from attendu then raise exception '% : obtenu « % », attendu « % »', quoi, obtenu, attendu; end if; raise notice 'ok : %', quoi; end $$;
create function pg_temp.refuse(quoi text, requete text) returns void language plpgsql as $$
begin
  begin execute requete; exception when insufficient_privilege or undefined_function then raise notice 'ok : %', quoi; return; end;
  raise exception '% : aurait dû être refusé', quoi;
end $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

set role anon;
select pg_temp.refuse('sans connexion : démo fermée', $$select public.consommer_demo(repeat('a', 64), 1, 1000000)$$);
select pg_temp.refuse('sans connexion : aucune séance', 'select public.ouvrir_seance(101, 3, true)');
reset role;

-- Un élève gratuit : trois dilemmes, pas un de plus, même en annonçant une limite plus haute.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001"}', false);
set role authenticated;
select pg_temp.verifier('premier dilemme', public.ouvrir_seance(101, 3, true), 'ok');
select pg_temp.verifier('même dilemme, message suivant', public.ouvrir_seance(101, 3, true), 'ok');
select pg_temp.verifier('autre dilemme pendant le premier', public.ouvrir_seance(102, 3, true), 'limite_jour');
select public.enregistrer_seance(101, 'n', 'd1', '{}', '', '', '', '', '', '', '[{"nom":"Kant"}]');
select pg_temp.verifier('plan enregistré', (select count(*)::text from sessions), '1');
select pg_temp.verifier('jeton rejoué après la fin', public.ouvrir_seance(101, 3, true), 'deja_fait');
select pg_temp.verifier('second dilemme le même jour', public.ouvrir_seance(102, 3, true), 'deja_fait');
reset role;
update seances_jour set jour = jour - 1, terminee_le = terminee_le - 1;
insert into seances_jour (user_id, jour, dilemme_id, terminee, terminee_le) select '00000000-0000-0000-0000-000000000001', jour_paris() - n, 110 + n, true, jour_paris() - n from generate_series(2, 3) n;
set role authenticated;
select pg_temp.verifier('quatrième dilemme gratuit', public.ouvrir_seance(103, 3, true), 'paiement');
select pg_temp.verifier('quatrième dilemme, limite annoncée à 9999', public.ouvrir_seance(103, 9999, true), 'paiement');
select pg_temp.refuse('s''offrir le pack sans payer', $$select public.activer_acces_demo('pack')$$);
select pg_temp.refuse('écrire un plan sans passer par le site', $$insert into sessions (user_id, date, dilemme) values (auth.uid(), current_date, 'x')$$);
select pg_temp.refuse('ancienne fonction upsert_session', $$select public.upsert_session(auth.uid(), 'n', 'd', current_date, '{}', '')$$);
select pg_temp.refuse('modifier son abonnement', $$insert into subscriptions (user_id, status) values (auth.uid(), 'active')$$);
reset role;

-- Le même élève, abonné : accès rouvert ; prélèvement échoué : accès fermé.
insert into subscriptions (user_id, status, plan, current_period_end) values ('00000000-0000-0000-0000-000000000001', 'active', 'mensuel', now() + interval '1 month');
set role authenticated; select pg_temp.verifier('abonné', public.ouvrir_seance(103, 3, false), 'ok'); reset role;
update subscriptions set status = 'impaye';
set role authenticated; select pg_temp.verifier('impayé', public.ouvrir_seance(103, 3, false), 'paiement'); reset role;

-- Un autre élève ne voit rien du premier.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000002"}', false);
set role authenticated;
select pg_temp.verifier('plans d''un autre élève', (select count(*)::text from sessions), '0');
select pg_temp.verifier('fiches d''un autre élève', (select count(*)::text from fiches_philosophes), '0');
reset role;

-- Compte anonyme : rien sans invitation ; avec, plusieurs dilemmes le même jour.
insert into invitations (code) values ('lien');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000003","is_anonymous":true}', false);
set role authenticated;
select pg_temp.verifier('anonyme sans invitation', public.ouvrir_seance(101, 3, true), 'paiement');
select pg_temp.verifier('invitation', public.activer_invitation('lien'), 'ok');
select pg_temp.verifier('invité', public.ouvrir_seance(101, 3, true), 'ok');
select public.enregistrer_seance(101, 'n', 'd1', '{}', '', '', '', '', '', '', '[]');
select pg_temp.verifier('invité, second dilemme le même jour', public.ouvrir_seance(102, 3, true), 'ok');
select public.supprimer_mon_compte();
reset role;
select pg_temp.verifier('compte supprimé', (select count(*)::text from auth.users), '2');
select pg_temp.verifier('invitation supprimée avec le compte', (select count(*)::text from invites), '0');
