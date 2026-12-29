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

-- Regeln aus supabase-regeln.sql
update private_settings set value='testkey' where key='resend_api_key'; truncate net.sent;
insert into internal_docs(dept,title,url) values('fussball','F','intern:f.pdf'),('boxen','B','intern:b.pdf');
insert into storage.objects(bucket_id,name) values('intern','f.pdf'),('intern','b.pdf');
select pg_temp.als('anon',null);
select pg_temp.soll('Kontaktformular', $$insert into submissions(type,dept,team,name,birth,email,phone,message,status) values('Probetraining','Boxen',null,'<b>N</b>','2014','x@test.invalid',null,'NACHRICHT <i>','neu')$$,1);
select pg_temp.soll('Antrag', $$insert into submissions(type,dept,name,email,status,birth,message,payload) values('Mitgliedsantrag','Fußball','Ü Ö','x@test.invalid','neu','GEHEIM-1','GEHEIM-2','{"IBAN":"GEHEIM"}')$$,1);
select pg_temp.soll('fremder Status', $$insert into submissions(name,email,status) values('x','x@test.invalid','angenommen')$$,-1);
select pg_temp.soll('fremdes Datum', $$insert into submissions(name,email,created_at) values('x','x@test.invalid','2099-01-01')$$,-1);
select pg_temp.soll('zu lang', $$insert into submissions(name,email,message) values('x','x@test.invalid',repeat('a',6000))$$,-1);
select pg_temp.soll('keine Mailadresse', $$insert into submissions(name,email) values('x','quatsch')$$,-1);
select pg_temp.soll('Hilfsfunktion gesperrt', $$select public.is_admin()$$,-1);
reset role;
do $$ begin if (select count(*) from net.sent)<>2 then raise 'Mailzahl %', (select count(*) from net.sent); end if; if (select count(*) from net.sent where body->>'html' like '%NACHRICHT &lt;i&gt;%' or body->>'html' like '%vorhanden</td><td>ja%')<>2 then raise 'Mailinhalt fehlt'; end if; if exists(select 1 from net.sent where body::text like '%GEHEIM%' or body->>'html' like '%<b>N%') then raise 'Mailinhalt'; end if; raise notice 'ok: Mails ohne IBAN, maskiert'; end $$;
delete from submissions where dept is null;
select pg_temp.als('authenticated',2);
select pg_temp.soll('Boxen sieht Box-Anfrage, nicht Fußball','select 1 from submissions',1);
select pg_temp.soll('Boxen sieht nur Box-Datei',$$select 1 from storage.objects where bucket_id='intern'$$,1);
select pg_temp.soll('Boxen löscht Fußball-Datei nicht',$$delete from storage.objects where name='f.pdf'$$,0);
select pg_temp.soll('Boxen bearbeitet Anfrage',$$update submissions set status='angenommen'$$,1);
reset role; select pg_temp.als('authenticated',5);
select pg_temp.soll('Nur-Lesen löscht keine Datei',$$delete from storage.objects$$,0);
select pg_temp.soll('Nur-Lesen lädt nichts hoch',$$insert into storage.objects(bucket_id,name) values('intern','x')$$,-1);
reset role; select pg_temp.als('authenticated',4);
select pg_temp.soll('Wartender sieht keine Datei',$$select 1 from storage.objects where bucket_id='intern'$$,0);
reset role; select pg_temp.als('authenticated',1);
select pg_temp.soll('Admin sieht alle Dateien',$$select 1 from storage.objects where bucket_id='intern'$$,2);
select pg_temp.soll('Admin sieht alle Anfragen',$$select 1 from submissions$$,2+1);
reset role;
insert into submissions(name,email) select 'x','x@test.invalid' from generate_series(1,40);
do $$ begin if (select count(*) from net.sent)>21 then raise 'Mailbremse %', (select count(*) from net.sent); end if; if (select count(*) from submissions)<40 then raise 'verloren'; end if; raise notice 'ok: Mailbremse, keine Anfrage verloren'; end $$;
do $$ declare m jsonb; s submissions; begin
  select * into s from submissions limit 1;
  s.email := 'a..b@x.de'; m := anfrage_mail(s, '{"mail_from":"a","mail_to":"b"}');
  if m ? 'reply_to' or m->>'html' not like '%Adresse oben%' then raise 'reply_to'; end if;
  s.email := 'a.b@x-y.de'; m := anfrage_mail(s, '{"mail_from":"a","mail_to":"b"}');
  if m->>'reply_to' <> 'a.b@x-y.de' then raise 'reply_to fehlt'; end if;
  raise notice 'ok: Antwortadresse nur wenn gültig';
end $$;

-- Antworten aus dem Admin-Bereich
truncate net.sent; delete from submissions;
insert into submissions(id, type, dept, name, email) values
  ('10000000-0000-4000-8000-000000000001', 'Probetraining', 'Boxen', 'B', 'boxer@test.example'),
  ('10000000-0000-4000-8000-000000000002', 'Probetraining', 'Fußball', 'F', 'kicker@test.example');
truncate net.sent;
create function pg_temp.sende(was text, nr int, erlaubt boolean, text_ text default 'Hallo') returns void language plpgsql as $$
begin
  begin perform public.antwort_senden(('10000000-0000-4000-8000-00000000000' || nr)::uuid, 'Betreff', text_);
  exception when others then if erlaubt then raise exception 'FEHLER: % (%)', was, sqlerrm; end if; raise notice 'ok: % abgelehnt', was; return; end;
  if not erlaubt then raise exception 'FEHLER: % war möglich', was; end if; raise notice 'ok: %', was;
end $$;
grant execute on all functions in schema pg_temp to public;
select pg_temp.als('anon', null); select pg_temp.sende('Besucher sendet', 1, false); reset role;
select pg_temp.als('authenticated', 5); select pg_temp.sende('Nur-Lesen sendet', 1, false); reset role;
select pg_temp.als('authenticated', 4); select pg_temp.sende('Nicht Freigeschalteter sendet', 1, false); reset role;
select pg_temp.als('authenticated', 2);
select pg_temp.sende('Boxen antwortet Fußball', 2, false);
select pg_temp.sende('leere Nachricht', 1, false, ' ');
select pg_temp.sende('Boxen antwortet Boxen', 1, true, 'Hallo <b>x</b>');
select pg_temp.sende('zweiter Klick', 1, false);
select pg_temp.soll('Antwort sichtbar', 'select 1 from antworten', 1);
select pg_temp.soll('Antwort nicht fälschbar', $$insert into antworten(submission_id, betreff, nachricht) values ('10000000-0000-4000-8000-000000000001', 'x', 'x')$$, -1);
reset role;
select pg_temp.als('anon', null); select pg_temp.soll('Besucher sieht keine Antworten', 'select 1 from antworten', -1); reset role;
do $$ declare b jsonb; begin
  if (select count(*) from net.sent) <> 1 then raise 'Anzahl %', (select count(*) from net.sent); end if;
  select body into b from net.sent;
  if b->'to' <> '["boxer@test.example"]' or b->'bcc' <> '["info@oesg08.de"]' or b->>'html' like '%<b>x%' then raise 'Antwortmail falsch: %', b; end if;
  raise notice 'ok: Antwort geht an die Person, Kopie an den Verein, Text maskiert';
end $$;
-- Empfänger nicht austauschbar, Ergebnis dauerhaft, Limit auch nach dem Löschen
select pg_temp.als('authenticated', 2);
select pg_temp.soll('E-Mail-Adresse einer Anfrage nicht änderbar', $$update submissions set email = 'fremd@test.example'$$, -1);
select pg_temp.soll('Status weiter änderbar', $$update submissions set status = 'erledigt'$$, 1);
do $$ begin if antwort_status((select id from antworten)) <> 'offen' then raise 'offen'; end if; end $$;
reset role;
insert into net._http_response select auftrag, 422, null from antworten;
select pg_temp.als('authenticated', 2);
do $$ begin if antwort_status((select id from antworten)) <> 'fehler' then raise 'fehler'; end if; end $$;
reset role; truncate net._http_response;
select pg_temp.als('authenticated', 2);
do $$ begin if antwort_status((select id from antworten)) <> 'fehler' then raise 'nicht dauerhaft'; end if; raise notice 'ok: Versandergebnis bleibt gespeichert'; end $$;
select pg_temp.sende('neuer Versuch nach Ablehnung', 1, true);
reset role;
insert into net._http_response select auftrag, null, 'timeout' from antworten where status = 'offen';
select pg_temp.als('authenticated', 2);
do $$ begin if antwort_status((select id from antworten where status = 'offen')) <> 'unklar' then raise 'unklar'; end if; raise notice 'ok: Zeitüberschreitung gilt als unklar'; end $$;
reset role;
insert into versand_protokoll select now() from generate_series(1, 40);
delete from antworten;
select pg_temp.als('authenticated', 2);
select pg_temp.sende('mehr als 40 Antworten in einer Stunde', 1, false);
select pg_temp.soll('Versandprotokoll nicht lesbar', 'select 1 from versand_protokoll', -1);
reset role;
-- Zwei-Faktor-Anmeldung
insert into auth.mfa_factors(user_id, status) values ('00000000-0000-4000-8000-000000000002', 'unverified');
select pg_temp.als('authenticated', 2);
do $$ begin if not can_edit() then raise 'FEHLER: angefangene Einrichtung sperrt aus'; end if; raise notice 'ok: angefangene Einrichtung sperrt nicht aus'; end $$;
reset role; update auth.mfa_factors set status = 'verified';
select pg_temp.als('authenticated', 2);
do $$ begin if can_edit() or is_approved() or is_admin() then raise 'FEHLER: ohne Code Zugriff'; end if; raise notice 'ok: ohne Code kein Zugriff'; end $$;
select pg_temp.soll('ohne Code keine Anfragen lesbar', 'select 1 from submissions', 0);
select pg_temp.soll('ohne Code keine Rechteanfrage', $$insert into rights_requests(user_id, wish_role) values (auth.uid(), 'admin')$$, -1);
select set_config('request.aal', 'aal2', false);
select pg_temp.soll('Rechteanfrage nicht selbst genehmigen', $$insert into rights_requests(user_id, wish_role, status) values (auth.uid(), 'admin', 'genehmigt')$$, -1);
select pg_temp.soll('Rechteanfrage stellen', $$insert into rights_requests(user_id, wish_role) values (auth.uid(), 'admin')$$, 1);
do $$ begin if not (can_edit() and is_approved()) then raise 'FEHLER: mit Code kein Zugriff'; end if; raise notice 'ok: mit Code Zugriff'; end $$;
reset role; select set_config('request.aal', '', false);
-- Bereiche und Bankdaten
insert into auth.users(id, email) values ('00000000-0000-4000-8000-000000000006', 'ohne@test.invalid'), ('00000000-0000-4000-8000-000000000007', 'alles@test.invalid');
update profiles set approved = true, role = 'redaktion' where email like 'ohne@%';
update profiles set approved = true, role = 'redaktion', alle_bereiche = true where email like 'alles@%';
delete from submissions; delete from bankdaten; delete from members where first_name = 'Bank';
insert into members(id, dept, first_name, last_name) values ('20000000-0000-4000-8000-000000000001', 'boxen', 'Bank', 'B');
select pg_temp.als('anon', null);
select pg_temp.soll('Antrag mit Bankdaten', $$insert into submissions(id, type, dept, name, email, payload) values ('30000000-0000-4000-8000-000000000001', 'Mitgliedsantrag', 'Boxen', 'A', 'a@test.invalid', '{"IBAN":"DE1","Kontoinhaber":"X","Vorname":"V"}')$$, 1);
select pg_temp.soll('übergroße Bankdaten', $$insert into submissions(name, email, payload) values ('X', 'x@test.invalid', jsonb_build_object('IBAN', repeat('9', 20000)))$$, -1);
select pg_temp.soll('allgemeine Frage', $$insert into submissions(id, name, email) values ('30000000-0000-4000-8000-000000000002', 'F', 'f@test.invalid')$$, 1);
select pg_temp.soll('fremde Bankdaten nicht überschreibbar', $$insert into submissions(id, name, email, payload) values ('30000000-0000-4000-8000-000000000001', 'B', 'b@test.invalid', '{"IBAN":"DE666"}') on conflict do nothing$$, 0);
select pg_temp.soll('Besucher liest keine Bankdaten', 'select 1 from bankdaten', -1);
reset role;
do $$ begin
  if exists (select 1 from submissions where payload ? 'IBAN') or (select daten->>'IBAN' from bankdaten) <> 'DE1' or not exists (select 1 from submissions where payload->>'Vorname' = 'V') then raise 'FEHLER: Bankdaten nicht abgetrennt'; end if;
  raise notice 'ok: Bankdaten abgetrennt';
end $$;
select pg_temp.als('authenticated', 6);
select pg_temp.soll('ohne Bereich keine Anfragen', 'select 1 from submissions', 0);
select pg_temp.soll('ohne Bereich keine Mitglieder', 'select 1 from members', 0);
reset role; select pg_temp.als('authenticated', 7);
select pg_temp.soll('alle Bereiche: alle Anfragen', 'select 1 from submissions', 2);
select pg_temp.soll('alle Bereiche: trotzdem keine Bankdaten', 'select 1 from bankdaten', 0);
select pg_temp.soll('Redaktion legt keine Bankdaten an', $$insert into bankdaten(daten) values ('{}')$$, -1);
select pg_temp.soll('Redaktion gibt sich nicht alle Bereiche', 'update profiles set alle_bereiche = true', 0);
select pg_temp.soll('Redaktion übernimmt als Mitglied', $$update submissions set status = 'angenommen', member_id = '20000000-0000-4000-8000-000000000001' where dept = 'Boxen'$$, 1);
select pg_temp.soll('Anfragen löschen', 'delete from submissions', 2);
reset role; select pg_temp.als('authenticated', 1);
select pg_temp.soll('Admin sieht Bankdaten des Mitglieds auch nach dem Löschen des Antrags', $$select 1 from bankdaten where member_id is not null and submission_id is null and daten->>'IBAN' = 'DE1'$$, 1);
select pg_temp.soll('Mitglied löschen', $$delete from members where first_name = 'Bank'$$, 1);
select pg_temp.soll('Bankdaten sind mit gelöscht', 'select 1 from bankdaten', 0);
reset role;
insert into submissions(id, name, email, payload) values ('30000000-0000-4000-8000-000000000003', 'A', 'a@test.invalid', '{"IBAN":"DE3"}');
insert into members(id, dept, first_name, last_name) values ('20000000-0000-4000-8000-000000000003', 'boxen', 'Bank', 'C');
update submissions set member_id = '20000000-0000-4000-8000-000000000003' where name = 'A';
delete from members where first_name = 'Bank';
do $$ begin if (select daten->>'IBAN' from bankdaten) is distinct from 'DE3' then raise 'FEHLER: Bankdaten weg, obwohl der Antrag noch da ist'; end if; raise notice 'ok: Mitglied gelöscht, Bankdaten bleiben am Antrag'; end $$;
delete from submissions;
do $$ begin if exists (select 1 from bankdaten) then raise 'FEHLER: verwaiste Bankdaten'; end if; raise notice 'ok: keine verwaisten Bankdaten'; end $$;
