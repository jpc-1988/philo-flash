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
create function pg_temp.echoue(quoi text, requete text, motif text) returns void language plpgsql as $$
begin
  begin execute requete; exception when others then if sqlerrm like motif then raise notice 'ok : %', quoi; return; end if; raise; end;
  raise exception '% : aurait dû échouer', quoi;
end $$;
-- Lignes touchées par une écriture directe : la RLS ne lève pas d'erreur, elle ne trouve rien.
create function pg_temp.touchees(requete text) returns text language plpgsql as $$
declare n integer; begin execute requete; get diagnostics n = row_count; return n::text; exception when insufficient_privilege then return '0'; end $$;
grant execute on all functions in schema pg_temp to anon, authenticated, service_role;

set role anon;
select pg_temp.refuse('sans connexion : démo fermée', $$select public.consommer_demo(repeat('a', 64), 1, 1000000)$$);
select pg_temp.refuse('sans connexion : aucune séance', 'select public.ouvrir_seance(101, 3, true)');
reset role;

-- Un élève gratuit : trois dilemmes, pas un de plus, même en annonçant une limite plus haute.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001"}', false);
set role authenticated;
select pg_temp.verifier('premier dilemme', public.ouvrir_seance(101, 3, true), 'ok');
select pg_temp.echoue('plan sans séance ouverte', $$select public.enregistrer_seance(999, 'n', 'd', '{}', '', '', '', '', '', '', '[]')$$, 'Aucune séance%');
select pg_temp.echoue('plan démesuré', $$select public.enregistrer_seance(101, 'n', 'd', to_jsonb(repeat('x', 200000)), '', '', '', '', '', '', '[]')$$, 'Plan trop long');
select pg_temp.echoue('séance gardée démesurée', $$insert into seances_en_cours (user_id, dilemme_id, jour, jeton) values (auth.uid(), 101, current_date, repeat('x', 500000))$$, '%seances_en_cours_taille%');
insert into seances_en_cours (user_id, dilemme_id, jour, jeton) values (auth.uid(), 101, current_date, 'j');
select public.consume_message(60);
select pg_temp.verifier('même dilemme, message suivant', public.ouvrir_seance(101, 3, true), 'ok');
select pg_temp.verifier('autre dilemme pendant le premier', public.ouvrir_seance(102, 3, true), 'limite_jour');
select public.enregistrer_seance(101, 'n', 'd1', '{}', '', '', '', '', '', '', '[{"nom":"Kant"}]');
select pg_temp.verifier('plan enregistré : la conversation est effacée', (select count(*)::text from seances_en_cours), '0');
select pg_temp.verifier('second envoi du même plan : le premier reste', public.enregistrer_seance(101, 'n', 'd2', '{}', '', '', '', '', '', '', '[]')::text, (select id::text from sessions));
select pg_temp.verifier('plan enregistré', (select string_agg(dilemme, ',') from sessions), 'd1');
select pg_temp.verifier('jeton rejoué après la fin', public.ouvrir_seance(101, 3, true), 'deja_fait');
select pg_temp.verifier('second dilemme le même jour', public.ouvrir_seance(102, 3, true), 'deja_fait');
reset role;
update seances_jour set jour = jour - 1, terminee_le = terminee_le - 1;
insert into seances_jour (user_id, jour, dilemme_id, terminee, terminee_le) select '00000000-0000-0000-0000-000000000001', jour_paris() - n, 110 + n, true, jour_paris() - n from generate_series(2, 3) n;
set role authenticated;
select pg_temp.verifier('quatrième dilemme gratuit', public.ouvrir_seance(103, 3, true), 'paiement');
select pg_temp.verifier('quatrième dilemme, limite annoncée à 9999', public.ouvrir_seance(103, 9999, true), 'paiement');
select pg_temp.verifier('affichage : même plafond', public.etat_acces(9999) ->> 'gratuites_restantes', '0');
select pg_temp.refuse('s''offrir le pack sans payer', $$select public.activer_acces_demo('pack')$$);
select pg_temp.refuse('insérer un plan directement dans la table', $$insert into sessions (user_id, date, dilemme) values (auth.uid(), current_date, 'x')$$);
select pg_temp.refuse('ancienne fonction upsert_session', $$select public.upsert_session(auth.uid(), 'n', 'd', current_date, '{}', '')$$);
select pg_temp.refuse('créer son abonnement', $$insert into subscriptions (user_id, status) values (auth.uid(), 'active')$$);
reset role;

-- Le même élève, abonné : accès rouvert ; prélèvement échoué : accès fermé.
insert into subscriptions (user_id, status, plan, current_period_end) values ('00000000-0000-0000-0000-000000000001', 'active', 'mensuel', now() + interval '1 month');
set role authenticated; select pg_temp.verifier('abonné', public.ouvrir_seance(103, 3, false), 'ok'); reset role;
update subscriptions set status = 'impaye';
set role authenticated; select pg_temp.verifier('impayé', public.ouvrir_seance(103, 3, false), 'paiement');
select pg_temp.verifier('réactiver soi-même son abonnement', pg_temp.touchees($$update subscriptions set status = 'active', current_period_end = null$$), '0');
select pg_temp.verifier('effacer ses dilemmes pour en retrouver', pg_temp.touchees('delete from seances_jour'), '0');
select pg_temp.verifier('remettre son compteur à zéro', pg_temp.touchees('update daily_usage set count = 0'), '0');
select pg_temp.verifier('limite de messages', public.consume_message(1)::text, 'false');
reset role;

-- Un autre élève ne voit rien du premier.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000002"}', false);
set role authenticated;
-- Toutes les tables, en lecture puis en écriture : une table ajoutée plus tard est vérifiée aussi.
do $$ declare t text; n bigint; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('select count(*) from %I', t) into n;
    if n > 0 then raise exception 'un autre élève lit % ligne(s) de %', n, t; end if;
    if pg_temp.touchees(format('delete from %I', t)) <> '0' then raise exception 'un autre élève efface des lignes de %', t; end if;
  end loop; raise notice 'ok : aucune table lisible ni effaçable par un autre élève';
end $$;
reset role;
select set_config('test.plan', (select id::text from sessions limit 1), false);
set role authenticated;
select public.supprimer_seance(current_setting('test.plan')::uuid);
reset role;

select pg_temp.verifier('le plan du premier élève est toujours là', (select count(*)::text from sessions), '1');

-- Une seule offre gratuite par adresse.
create function pg_temp.connecter(n integer) returns void language sql as $$ select set_config('request.jwt.claims', format('{"sub":"00000000-0000-0000-0000-0000000000%s"}', n), false) $$;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000010', 'Prenom.Nom@gmail.com'), ('00000000-0000-0000-0000-000000000011', 'prenomnom+2@googlemail.com'),
  ('00000000-0000-0000-0000-000000000012', 'prenom.nom@lycee.fr'), ('00000000-0000-0000-0000-000000000013', 'prenomnom@lycee.fr'), ('00000000-0000-0000-0000-000000000014', 'essai+a@site.fr');
insert into gratuites_par_adresse values (empreinte_adresse('essai@site.fr'), 3);
select pg_temp.connecter(10);
set role authenticated;
select pg_temp.verifier('adresse : premier compte', public.ouvrir_seance(101, 3, true), 'ok');
select pg_temp.verifier('adresse : poursuivre ne compte pas deux fois', public.ouvrir_seance(101, 3, true), 'ok');
select pg_temp.refuse('tester une adresse depuis le navigateur', $$select public.empreinte_adresse('a@b.fr')$$);
select pg_temp.verifier('ce qui est gardé sur mon adresse', public.mon_empreinte() ->> 'dilemmes_gratuits_commences', '1');
select pg_temp.refuse('effacer les empreintes depuis le navigateur', 'select public.purger_empreintes()');
select pg_temp.refuse('lire la dépense depuis le navigateur', 'select public.depenses()');
select pg_temp.refuse('fausser la dépense depuis le navigateur', 'select public.noter_depense(1)');
reset role;
select pg_temp.verifier('aucune adresse en clair', (select count(*)::text from gratuites_par_adresse where empreinte ~ '@' or length(empreinte) <> 64), '0');
select pg_temp.connecter(11);
set role authenticated;
select pg_temp.verifier('même boîte (+2, sans point, googlemail) : il reste deux dilemmes', public.etat_acces(3) ->> 'gratuites_restantes', '2');
select pg_temp.verifier('même boîte, deuxième dilemme', public.ouvrir_seance(102, 3, true), 'ok');
reset role;
update gratuites_par_adresse set nombre = 3 where empreinte = empreinte_adresse('prenomnom@gmail.com');
insert into seances_jour (user_id, jour, dilemme_id, terminee) values ('00000000-0000-0000-0000-000000000010', jour_paris() - 1, 199, true);
update seances_jour set terminee = true, terminee_le = jour_paris() - 1 where user_id = '00000000-0000-0000-0000-000000000011';
set role authenticated;
select pg_temp.verifier('même boîte, offre épuisée', public.ouvrir_seance(103, 3, true), 'paiement');
select pg_temp.verifier('même boîte : la page le dit', public.etat_acces(3) ->> 'adresse_deja_servie', 'true');
select public.supprimer_mon_compte();
reset role;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000011', 'prenomnom@gmail.com');
set role authenticated;
select pg_temp.verifier('compte supprimé puis recréé : pas de nouvelle offre', public.ouvrir_seance(103, 3, true), 'paiement');
reset role;
insert into subscriptions (user_id, status, plan) values ('00000000-0000-0000-0000-000000000011', 'active', 'pack');
set role authenticated; select pg_temp.verifier('même boîte, formule payée : ouvert', public.ouvrir_seance(103, 3, true), 'ok'); reset role;
select pg_temp.verifier('un dilemme payé ne compte pas', (select nombre::text from gratuites_par_adresse where empreinte = empreinte_adresse('prenomnom@gmail.com')), '3');
select pg_temp.verifier('affichage : le dilemme payé non plus', (select string_agg(gratuite::text, ',') from seances_jour where user_id = '00000000-0000-0000-0000-000000000011'), 'false');
do $$ declare s text; begin foreach s in array array['litige', 'rembourse'] loop
  update subscriptions set status = s where user_id = '00000000-0000-0000-0000-000000000011'; perform pg_temp.verifier('accès fermé : ' || s, acces_actif()::text, 'false');
end loop; end $$;
select pg_temp.connecter(12); set role authenticated; select pg_temp.verifier('autre boîte', public.ouvrir_seance(101, 3, true), 'ok'); reset role;
select pg_temp.connecter(13); set role authenticated; select pg_temp.verifier('hors Gmail, un point change la boîte', public.etat_acces(3) ->> 'gratuites_restantes', '3'); reset role;
select pg_temp.connecter(14);
set role authenticated; select pg_temp.verifier('compte d''essai non exempté', public.ouvrir_seance(101, 3, true), 'paiement'); reset role;
insert into adresses_exemptees values (empreinte_adresse('essai@site.fr'));
set role authenticated; select pg_temp.verifier('compte d''essai exempté', public.ouvrir_seance(101, 3, true), 'ok'); reset role;
update gratuites_par_adresse set maj = now() - interval '13 months' where empreinte = empreinte_adresse('essai@site.fr');
select pg_temp.connecter(13); set role authenticated; select pg_temp.verifier('nouvelle adresse', public.ouvrir_seance(101, 3, true), 'ok'); reset role;
select pg_temp.verifier('empreinte de plus de 12 mois effacée', (select count(*)::text from gratuites_par_adresse where empreinte = empreinte_adresse('essai@site.fr')), '0');
select pg_temp.connecter(12); set role authenticated; select pg_temp.verifier('l''empreinte d''un autre ne sort pas', public.mon_empreinte() ->> 'dilemmes_gratuits_commences', '1'); reset role;
update gratuites_par_adresse set maj = now() - case when empreinte = empreinte_adresse('prenom.nom@lycee.fr') then interval '13 months' else interval '11 months' end;
select public.purger_empreintes();
select pg_temp.verifier('effacement quotidien : 13 mois oui, 11 mois non', (select count(*) filter (where empreinte = empreinte_adresse('prenom.nom@lycee.fr')) || ' ' || (count(*) > 0) from gratuites_par_adresse), '0 true');
delete from auth.users where email is not null;

-- Un mois payé avant d'avoir fini son offre gratuite ne la consomme pas.
insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000021', 'payant@exemple.fr');
insert into subscriptions (user_id, status, plan) values ('00000000-0000-0000-0000-000000000021', 'active', 'mensuel');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000021"}', false);
do $$ begin for n in 101..104 loop
  perform pg_temp.verifier('dilemme payé ' || n, public.ouvrir_seance(n, 3, true), 'ok');
  update seances_jour set terminee = true, terminee_le = jour_paris() - 1, jour = jour_paris() - 1 where not terminee;
end loop; end $$;
do $$ declare c record; begin for c in select * from (values ('active', 23, true), ('active', 25, false), ('cancelling', 1, false)) v(s, h, attendu) loop
  update subscriptions set status = c.s, current_period_end = now() - make_interval(hours => c.h) where user_id = '00000000-0000-0000-0000-000000000021';
  perform pg_temp.verifier('fin dépassée de ' || c.h || ' h, ' || c.s, acces_actif()::text, c.attendu::text);
end loop; end $$;
update subscriptions set status = 'active', stripe_subscription_id = 's'; select public.resilier_demo();
select pg_temp.verifier('vrai abonnement : resilier_demo sans effet', (select status from subscriptions where user_id = '00000000-0000-0000-0000-000000000021'), 'active');
update subscriptions set stripe_subscription_id = null; select public.resilier_demo();
select pg_temp.verifier('formule simulée : résiliée', (select status from subscriptions where user_id = '00000000-0000-0000-0000-000000000021'), 'cancelling');
update subscriptions set status = 'cancelled' where user_id = '00000000-0000-0000-0000-000000000021';
select pg_temp.verifier('après l''abonnement : l''offre gratuite est intacte', (public.etat_acces(3) ->> 'gratuites_restantes') || ' ' || (public.etat_acces(3) ->> 'adresse_deja_servie') || ' ' || public.ouvrir_seance(105, 3, true), '3 false ok');
select pg_temp.verifier('et ce dilemme-là compte', public.etat_acces(3) ->> 'gratuites_restantes', '2');
-- Un fuseau où la date UTC et celle de Paris diffèrent toujours de la date du serveur : seul le jour de Paris doit être écrit.
set timezone = 'Pacific/Kiritimati'; select public.consume_message(60); set timezone = 'Pacific/Pago_Pago'; select public.consume_message(60); reset timezone;
select pg_temp.verifier('messages comptés au jour de Paris', (select string_agg(day::text || ' ' || count, ',') from daily_usage where user_id = '00000000-0000-0000-0000-000000000021'), jour_paris() || ' 2');
delete from auth.users where email is not null;

-- Dépense : par jour et par mois de Paris, écrite par le serveur seul.
set role service_role; select public.noter_depense(1500000); select public.noter_depense(500000); reset role;
insert into depenses_ia values (date_trunc('month', jour_paris())::date - 1, 9000000);
set role service_role; select pg_temp.verifier('dépense du jour et du mois', public.depenses()::text, '{"jour": 2000000, "mois": 2000000}'); reset role;
insert into depenses_ia select jour_paris() + n, 1 from unnest(array[-1, 1]) n on conflict do nothing;
select pg_temp.verifier('dépense du jour seul', public.depenses() ->> 'jour', '2000000');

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

-- Comptes effacés automatiquement : un cas par ligne, avec l'âge du compte et ce qui le garde.
create temp table cas (n integer, nom text, efface boolean);
insert into cas values (31, 'invité, accès fini depuis 31 jours', true), (32, 'invité, accès fini depuis 29 jours', false), (33, 'anonyme sans invitation, 31 jours', true),
  (34, 'élève, 2 ans et un jour sans activité', true), (35, 'élève, moins de 2 ans', false), (36, 'vieille connexion, session encore utilisée', false), (37, 'vieille connexion, message récent', false),
  (38, 'pack fini depuis 6 mois', false), (39, 'abonnement Stripe vivant, dates anciennes', false), (40, 'abonnement arrêté depuis longtemps', true), (41, 'compte protégé', false), (42, 'plan montré en exemple', false), (43, 'accès sans date de fin', false), (44, 'plan récent', false), (45, 'reconnecté hier', false);
create function pg_temp.u(n integer) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000000' || n)::uuid $$;
insert into auth.users (id, email, is_anonymous, created_at, last_sign_in_at) select pg_temp.u(n), case when n > 33 then n || '@exemple.fr' end, n <= 33,
  now() - case when n = 33 then interval '31 days' when n = 35 then interval '2 years' - interval '1 day' else interval '2 years 1 day' end, now() - case when n = 35 then interval '2 years' - interval '1 day' else interval '2 years 1 day' end from cas;
insert into subscriptions (user_id, status, plan, current_period_end, stripe_subscription_id) values
  (pg_temp.u(31), 'active', 'invite', now() - interval '31 days', null), (pg_temp.u(32), 'active', 'invite', now() - interval '29 days', null), (pg_temp.u(38), 'active', 'pack', now() - interval '6 months', null),
  (pg_temp.u(39), 'impaye', 'mensuel', now() - interval '3 years', 's1'), (pg_temp.u(40), 'cancelled', 'mensuel', now() - interval '3 years', 's2'), (pg_temp.u(43), 'active', 'pack', null, null);
update auth.users set last_sign_in_at = now() - interval '1 day' where id = pg_temp.u(45);
insert into auth.sessions values (pg_temp.u(36), now() - interval '3 years', now() at time zone 'UTC' - interval '1 month');
insert into daily_usage values (pg_temp.u(37), current_date - 30, 1);
insert into comptes_proteges values (pg_temp.u(41));
insert into sessions (id, user_id, notion, dilemme, date, created_at, plan_dissertation, exigence_bac) select pg_temp.u(n), pg_temp.u(n), 'n', 'd', current_date, now() - case when n = 44 then interval '1 day' else interval '3 years' end, '{}', '' from unnest(array[34, 42, 44]) n;
insert into fiches_philosophes (user_id, session_id, notion, dilemme, nom, contextualisation, these_dans_discussion, comment_utiliser) values (pg_temp.u(34), pg_temp.u(34), 'n', 'd', 'Kant', '', '', '');
update invitations set exemples = array[pg_temp.u(42)];
select pg_temp.verifier('à effacer : ' || nom, (exists (select 1 from comptes_a_effacer() where user_id = pg_temp.u(n)))::text, efface::text) from cas;
set role authenticated; select pg_temp.refuse('la purge n''est pas ouverte au navigateur', 'select public.purger_comptes()'); select pg_temp.refuse('ni la liste', 'select * from public.comptes_a_effacer()'); reset role;
select pg_temp.verifier('nombre effacé', public.purger_comptes()::text, (select count(*)::text from cas where efface));
select pg_temp.verifier('seuls ceux-là sont partis', (select string_agg(n::text, ',' order by n) from cas where not exists (select 1 from auth.users where id = pg_temp.u(n))), (select string_agg(n::text, ',' order by n) from cas where efface));
select pg_temp.verifier('leurs plans aussi', (select count(*)::text from sessions where user_id = pg_temp.u(34)), '0');
select pg_temp.verifier('seconde nuit : rien', public.purger_comptes()::text, '0');

-- Alertes : comptées par jour, fermées au navigateur. Un abonnement vivant empêche d'effacer le compte.
set role service_role; select public.noter_alerte('A', 'x'), public.noter_alerte('A', 'x'), public.noter_alerte('A', null); reset role;
select pg_temp.verifier('alertes comptées', (select string_agg(ref || '=' || nombre, ',' order by ref) from alertes), '=1,x=2');
insert into auth.users (id) values (pg_temp.u(50));
insert into subscriptions (user_id, status, plan, stripe_subscription_id) values (pg_temp.u(50), 'impaye', 'mensuel', 's50');
select set_config('request.jwt.claims', json_build_object('sub', pg_temp.u(50))::text, false);
set role authenticated;
select pg_temp.refuse('alertes fermées au navigateur', $$select public.noter_alerte('A', 'x')$$); select pg_temp.refuse('ni leur nombre', 'select public.alertes_recentes()');
select pg_temp.verifier('alertes illisibles', (select count(*)::text from alertes), '0');
select pg_temp.echoue('compte avec un abonnement vivant', 'select public.supprimer_mon_compte()', 'Abonnement en cours%');
reset role; update subscriptions set status = 'cancelled' where user_id = pg_temp.u(50); set role authenticated;
select public.supprimer_mon_compte(); reset role;
select pg_temp.verifier('abonnement arrêté : compte effacé', (select count(*)::text from auth.users where id = pg_temp.u(50)), '0');

-- Un compte qui résiste à la purge laisse une alerte ; les alertes de plus de 12 mois partent ; /api/sante compte les récentes.
delete from alertes; insert into alertes (jour, code, derniere) values (current_date - 400, 'vieille', now() - interval '400 days'), (current_date - 30, 'ancienne', now() - interval '30 days');
insert into auth.users (id, is_anonymous, created_at) values (pg_temp.u(51), true, now() - interval '3 years');
create function public.essai_resiste() returns trigger language plpgsql as $$ begin raise exception 'non'; end; $$;
create trigger essai_resiste before delete on auth.users for each row execute function public.essai_resiste();
select pg_temp.verifier('compte qui résiste : rien d''effacé', public.purger_comptes()::text, '0');
select pg_temp.verifier('mais une alerte, et la vieille est partie', (select string_agg(code || ' ' || ref, ',' order by derniere) from alertes), 'ancienne ,COMPTE NON EFFACÉ par purger_comptes P0001');
set role service_role; select pg_temp.verifier('alertes récentes', public.alertes_recentes()::text, '1'); reset role;
drop trigger essai_resiste on auth.users; drop function public.essai_resiste();
