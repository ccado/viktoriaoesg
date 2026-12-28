-- Zugriffsregeln mit erfundenen Daten: jede Zeile ist eine Erwartung, Abweichungen brechen ab
insert into invites(email, role) values ('geladen@test.invalid', 'admin');
insert into auth.users(id, email) values
  ('00000000-0000-4000-8000-000000000001', 'admin@test.invalid'),
  ('00000000-0000-4000-8000-000000000002', 'boxen@test.invalid'),
  ('00000000-0000-4000-8000-000000000003', 'wartet@test.invalid'),
  ('00000000-0000-4000-8000-000000000004', 'Geladen@test.invalid'),
  ('00000000-0000-4000-8000-000000000005', 'lesen@test.invalid');
update profiles set approved = true, role = 'admin' where email like 'admin@%';
update profiles set approved = true, role = 'redaktion', scope_depts = '{boxen}' where email like 'boxen@%';
update profiles set approved = true, role = 'lesen', scope_depts = '{boxen}' where email like 'lesen@%';
insert into members(dept, first_name, last_name) values ('boxen', 'A', 'A'), ('fussball', 'B', 'B');
insert into submissions(name, email, dept) values ('A', 'a@test.invalid', 'fussball');
insert into private_settings values ('test', 'geheim');

create function pg_temp.als(rolle text, nr int) returns void language plpgsql as $$
begin
  perform set_config('request.uid', case when nr is null then '' else '00000000-0000-4000-8000-00000000000' || nr end, false);
  execute 'set role ' || rolle;
end $$;
-- Führt sql aus und vergleicht die Zahl der betroffenen oder gelesenen Zeilen. -1 heißt: abgelehnt
create function pg_temp.soll(was text, sql text, erwartet int) returns void language plpgsql as $$
declare n int;
begin
  begin execute sql; get diagnostics n = row_count;
  exception when insufficient_privilege then n := -1; end;
  if n is distinct from erwartet then raise exception 'FEHLER: % (erwartet %, war %)', was, erwartet, n; end if;
  raise notice 'ok: %', was;
end $$;
grant execute on all functions in schema pg_temp to public;

select pg_temp.als('anon', null);
select pg_temp.soll('Besucher liest Inhalte', 'select 1 from site_content', 1);
select pg_temp.soll('Besucher liest keine Anfragen', 'select 1 from submissions', 0);
select pg_temp.soll('Besucher liest keine Mitglieder', 'select 1 from members', 0);
select pg_temp.soll('Besucher liest keine Zugänge', 'select 1 from profiles', 0);
select pg_temp.soll('Besucher liest keine Einladungen', 'select 1 from invites', 0);
select pg_temp.soll('Besucher liest keine geheimen Einstellungen', 'select 1 from private_settings', 0);
select pg_temp.soll('Besucher ändert keine Inhalte', 'update site_content set data = ''{}''', 0);
select pg_temp.soll('Besucher löscht keine Anfragen', 'delete from submissions', 0);
select pg_temp.soll('Besucher schickt eine Anfrage', 'insert into submissions(name, email) values (''x'', ''x@test.invalid'')', 1);
reset role;
select pg_temp.als('authenticated', 3);
select pg_temp.soll('Wartender liest keine Anfragen', 'select 1 from submissions', 0);
select pg_temp.soll('Wartender liest keine Mitglieder', 'select 1 from members', 0);
select pg_temp.soll('Wartender sieht nur sich', 'select 1 from profiles', 1);
select pg_temp.soll('Wartender schaltet sich nicht frei', 'update profiles set approved = true, role = ''admin''', 0);
select pg_temp.soll('Wartender ändert keine Inhalte', 'update site_content set data = ''{}''', 0);
reset role;
select pg_temp.als('authenticated', 4);
select pg_temp.soll('Eingeladener ist nicht automatisch freigeschaltet', 'select 1 from profiles where approved', 0);
select pg_temp.soll('Eingeladener liest keine Mitglieder', 'select 1 from members', 0);
reset role;
select pg_temp.als('authenticated', 2);
select pg_temp.soll('Boxen sieht nur Boxen', 'select 1 from members', 1);
select pg_temp.soll('Boxen ändert Fußball nicht', 'update members set notes = ''x'' where dept = ''fussball''', 0);
select pg_temp.soll('Boxen legt kein Fußball-Mitglied an', 'insert into members(dept, first_name, last_name) values (''fussball'', ''x'', ''x'')', -1);
select pg_temp.soll('Redaktion macht sich nicht zum Admin', 'update profiles set role = ''admin''', 0);
reset role;
select pg_temp.als('authenticated', 5);
select pg_temp.soll('Nur-Lesen ändert keine Inhalte', 'update site_content set data = ''{}''', 0);
select pg_temp.soll('Nur-Lesen legt keine Mitglieder an', 'insert into members(dept, first_name, last_name) values (''boxen'', ''x'', ''x'')', -1);
reset role;
select pg_temp.als('authenticated', 1);
select pg_temp.soll('Admin sieht alle Mitglieder', 'select 1 from members', 2);
select pg_temp.soll('Admin schaltet frei', 'update profiles set approved = true where email like ''wartet@%''', 1);
reset role;
