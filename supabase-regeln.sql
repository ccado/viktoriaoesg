-- ÖSG Viktoria 08: aktuelle Zugriffsregeln, als letzte Datei ausführen.
-- Ändert keine gespeicherten Daten. Darf wiederholt werden.

-- 1) Kurzname wie in der Oberfläche: "Fußball" -> fussball, "E1-Junioren (Kreisliga)" -> e1-junioren
create or replace function public.kurzname(x text) returns text
language sql immutable set search_path = public as $$
  select trim(both '-' from regexp_replace(
    replace(replace(replace(replace(lower(regexp_replace(coalesce(x, ''), '\s*\([^)]*\)\s*$', '')), 'ä','ae'),'ö','oe'),'ü','ue'),'ß','ss'),
    '[^a-z0-9]+', '-', 'g'));
$$;

-- 2) Formular: nur plausible Anfragen, Status und interne Felder nicht von außen setzbar
drop policy if exists "anfragen anlegen" on public.submissions;
create policy "anfragen anlegen" on public.submissions for insert to anon, authenticated with check (
  status = 'neu' and note is null and member_id is null and created_at = now()
  and length(btrim(name)) between 1 and 250
  and length(email) between 5 and 254 and email ~ '^[^[:space:]@<>"]+@[^[:space:]@<>"]+\.[^[:space:]@<>"]+$'
  and length(coalesce(type, '')) <= 100 and length(coalesce(dept, '')) <= 100 and length(coalesce(team, '')) <= 200
  and length(coalesce(birth, '')) <= 20 and length(coalesce(phone, '')) <= 60 and length(coalesce(message, '')) <= 5000
  and (payload is null or (jsonb_typeof(payload) = 'object' and length(payload::text) <= 10000))
);

-- 3) Abteilungszugänge finden ihre Anfragen (Formular speichert Namen, Rechte nutzen Kurznamen)
create or replace function public.anfrage_sichtbar(d text, t text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or public.scope_offen()
      or (d is null and cardinality(public.my_depts()) + cardinality(public.my_teams()) > 0)
      or public.kurzname(d) = any(public.my_depts())
      or (coalesce(t, '') <> '' and public.kurzname(t) = any(public.my_teams()));
$$;
drop policy if exists "anfragen lesen" on public.submissions;
create policy "anfragen lesen" on public.submissions for select to authenticated
  using (public.is_approved() and public.anfrage_sichtbar(dept, team));
drop policy if exists "anfragen bearbeiten" on public.submissions;
create policy "anfragen bearbeiten" on public.submissions for update to authenticated
  using (public.can_edit() and public.anfrage_sichtbar(dept, team))
  with check (public.can_edit() and public.anfrage_sichtbar(dept, team));
drop policy if exists "anfragen loeschen" on public.submissions;
create policy "anfragen loeschen" on public.submissions for delete to authenticated
  using (public.can_edit() and public.anfrage_sichtbar(dept, team));

-- 4) Interne Dateien: sichtbar nur, wenn auch der Eintrag dazu sichtbar ist
do $$ declare p record; begin
  for p in select policyname from pg_policies where schemaname = 'storage' and tablename = 'objects'
    and coalesce(qual, '') || coalesce(with_check, '') like '%''intern''%'
  loop execute format('drop policy %I on storage.objects', p.policyname); end loop;
end $$;
create policy "intern dateien lesen" on storage.objects for select to authenticated using (
  bucket_id = 'intern' and public.is_approved() and (public.is_admin() or owner_id = auth.uid()::text
    or exists (select 1 from public.internal_docs d where d.url = 'intern:' || objects.name)));
create policy "intern dateien hochladen" on storage.objects for insert to authenticated
  with check (bucket_id = 'intern' and public.can_edit());
create policy "intern dateien loeschen" on storage.objects for delete to authenticated using (
  bucket_id = 'intern' and public.can_edit() and (public.is_admin() or owner_id = auth.uid()::text
    or exists (select 1 from public.internal_docs d where d.url = 'intern:' || objects.name and public.darf_schreiben(d.dept, d.team))));
update storage.buckets set file_size_limit = 10485760,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif','application/pdf']
 where id in ('medien', 'intern');

-- 5) Benachrichtigung: Eingaben maskiert, Mailfehler verhindern nie eine Anfrage,
--    höchstens 20 Mails pro Stunde (die Anfragen werden trotzdem gespeichert)
create or replace function public.html_text(x text) returns text language sql immutable set search_path = public as $$
  select replace(replace(replace(replace(replace(left(coalesce(x, ''), 5000), '&','&amp;'),'<','&lt;'),'>','&gt;'),'"','&quot;'),'''','&#39;');
$$;
-- Inhalt der Mail. Bei Mitgliedsanträgen ohne Bankdaten, Adresse, Geburtsdatum, Elternangaben und Anmerkungstext
create or replace function public.anfrage_mail(s public.submissions, cfg jsonb, nachgereicht boolean default false) returns jsonb
language plpgsql stable set search_path = public as $$
declare
  antrag boolean := coalesce(s.type, '') = 'Mitgliedsantrag';
  antwort_an text := case when s.email ~ '^[A-Za-z0-9_%+-]+(\.[A-Za-z0-9_%+-]+)*@([A-Za-z0-9-]+\.)+[A-Za-z]{2,}$' then s.email end;
  zeilen text := '';
  f record;
begin
  for f in select * from (values
      (1, 'Eingegangen', to_char(s.created_at at time zone 'Europe/Berlin', 'DD.MM.YYYY HH24:MI') || ' Uhr'),
      (2, 'Abteilung', s.dept), (3, 'Mannschaft', s.team), (4, 'Name', s.name),
      (5, 'Geburtsjahr', case when not antrag then s.birth end), (6, 'E-Mail', s.email), (7, 'Telefon', s.phone),
      (8, 'Anmerkung vorhanden', case when antrag then case when btrim(coalesce(s.message, '')) <> '' then 'ja, im Admin-Bereich ansehen' else 'nein' end end)
    ) v(nr, k, w) where coalesce(btrim(w), '') <> '' order by nr loop
    zeilen := zeilen || '<tr><td style="padding:4px 14px 4px 0;color:#667;vertical-align:top">' || f.k || '</td><td>' || html_text(f.w) || '</td></tr>';
  end loop;
  return jsonb_strip_nulls(jsonb_build_object(
    'from', cfg->>'mail_from',
    'to', to_jsonb(string_to_array(cfg->>'mail_to', ',')),
    'subject', left(regexp_replace(case when nachgereicht then 'Nachgereicht: ' else 'Neu: ' end || coalesce(s.type, 'Anfrage')
      || coalesce(' (' || nullif(s.dept, '') || ')', '') || ' von ' || left(s.name, 60), '[[:cntrl:]]', ' ', 'g'), 150),
    'html', '<div style="font-family:Arial,sans-serif;font-size:15px;max-width:640px"><h2 style="margin:0 0 12px">' || html_text(coalesce(s.type, 'Anfrage')) || '</h2>'
      || '<table style="border-collapse:collapse;font-size:15px">' || zeilen || '</table>'
      || case when not antrag and btrim(coalesce(s.message, '')) <> '' then '<p style="white-space:pre-wrap;background:#f5f7fa;padding:12px 14px">' || html_text(s.message) || '</p>' else '' end
      || case when antrag then '<p>Adresse, Geburtsdatum und Bankdaten stehen aus Datenschutzgründen nur im Admin-Bereich.</p>' else '' end
      || '<p><a href="https://oesg08.de/admin.html#anfragen">Im Admin-Bereich öffnen</a></p>'
      || '<p style="font-size:13px;color:#667">' || case when antwort_an is null then 'Zum Antworten bitte die E-Mail-Adresse oben verwenden.' else 'Wenn du auf diese Mail antwortest, geht deine Antwort direkt an die Person.' end || '</p></div>',
    'reply_to', antwort_an));
end $$;
revoke execute on function public.anfrage_mail(public.submissions, jsonb, boolean) from public, anon, authenticated;
create or replace function public.notify_new_submission() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare cfg jsonb;
begin
  begin
    select jsonb_object_agg(key, value) into cfg from private_settings;
    if coalesce(cfg->>'resend_api_key', 'HIER_RESEND_API_KEY_EINSETZEN') = 'HIER_RESEND_API_KEY_EINSETZEN' then return new; end if;
    if (select count(*) from submissions where created_at > now() - interval '1 hour') > 20 then return new; end if;
    perform net.http_post(
      url := 'https://api.resend.com/emails',
      headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || (cfg->>'resend_api_key')),
      body := anfrage_mail(new, cfg));
  exception when others then raise warning 'Benachrichtigung fehlgeschlagen: %', sqlerrm;
  end;
  return new;
end $$;

-- 6) Antworten aus dem Admin-Bereich verschicken. Empfänger ist immer die Adresse der Anfrage,
--    deshalb dürfen Angemeldete an Anfragen nur Status und Mitgliedsnummer ändern.
revoke update on public.submissions from anon, authenticated;
grant update (status, member_id) on public.submissions to authenticated;
create table if not exists public.antworten (
  id            uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions(id) on delete cascade,
  created_at    timestamptz not null default now(),
  von           text,
  betreff       text not null,
  nachricht     text not null,
  auftrag       bigint,
  status        text not null default 'offen'   -- offen | verschickt | fehler | unklar
);
-- Zählt den Versand auch dann weiter, wenn die Anfrage gelöscht wurde. Ohne Inhalt und Empfänger.
create table if not exists public.versand_protokoll (created_at timestamptz not null default now(), von uuid);
alter table public.versand_protokoll enable row level security;
revoke all on public.versand_protokoll from anon, authenticated;
create index if not exists antworten_submission_idx on public.antworten (submission_id);
alter table public.antworten enable row level security;
revoke all on public.antworten from anon, authenticated;
grant select on public.antworten to authenticated;
drop policy if exists "antworten lesen" on public.antworten;
create policy "antworten lesen" on public.antworten for select to authenticated
  using (exists (select 1 from public.submissions s where s.id = submission_id));

create or replace function public.antwort_senden(anfrage uuid, betreff text, nachricht text) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare s submissions; cfg jsonb; neu uuid; nr bigint; absender text;
begin
  select * into s from submissions where id = anfrage;
  if s.id is null or not (can_edit() and anfrage_sichtbar(s.dept, s.team)) then raise exception 'Keine Berechtigung'; end if;
  if length(btrim(coalesce(betreff, ''))) not between 1 and 200 or length(btrim(coalesce(nachricht, ''))) not between 1 and 5000 then
    raise exception 'Betreff oder Nachricht fehlt oder ist zu lang'; end if;
  if s.email !~ '^[A-Za-z0-9_%+-]+(\.[A-Za-z0-9_%+-]+)*@([A-Za-z0-9-]+\.)+[A-Za-z]{2,}$' then raise exception 'Die E-Mail-Adresse der Anfrage ist ungültig'; end if;
  -- Schutz vor versehentlichem Mehrfachversand und Missbrauch eines Zugangs
  perform pg_advisory_xact_lock(hashtext('antwort_senden'));
  if exists (select 1 from antworten a where a.submission_id = anfrage and a.status <> 'fehler' and a.created_at > now() - interval '30 seconds') then
    raise exception 'An diese Person ging gerade schon eine Antwort'; end if;
  if (select count(*) from versand_protokoll v where v.created_at > now() - interval '1 hour') >= 40 then
    raise exception 'Zu viele Antworten in einer Stunde, bitte später weitermachen'; end if;
  select jsonb_object_agg(key, value) into cfg from private_settings;
  if coalesce(cfg->>'resend_api_key', 'HIER_RESEND_API_KEY_EINSETZEN') = 'HIER_RESEND_API_KEY_EINSETZEN' then raise exception 'Der Mailversand ist nicht eingerichtet'; end if;
  select email into absender from profiles where id = auth.uid();
  select net.http_post(
    url := 'https://api.resend.com/emails',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || (cfg->>'resend_api_key')),
    body := jsonb_build_object('from', cfg->>'mail_from', 'to', jsonb_build_array(s.email), 'bcc', to_jsonb(string_to_array(cfg->>'mail_to', ',')),
      'reply_to', split_part(cfg->>'mail_to', ',', 1),
      'subject', regexp_replace(btrim(betreff), '[[:cntrl:]]', ' ', 'g'), 'text', nachricht,
      'html', '<div style="font-family:Arial,sans-serif;font-size:15px;white-space:pre-wrap">' || html_text(nachricht) || '</div>'),
    timeout_milliseconds := 10000) into nr;
  insert into versand_protokoll (von) values (auth.uid());
  delete from versand_protokoll v where v.created_at < now() - interval '90 days';
  insert into antworten (submission_id, von, betreff, nachricht, auftrag) values (anfrage, absender, btrim(betreff), nachricht, nr) returning id into neu;
  return neu;
end $$;

-- Ergebnis des Versands, wird dauerhaft gespeichert, weil pg_net es nach einigen Stunden löscht.
-- Ohne Rückmeldung (Zeitüberschreitung) bleibt es unklar, die Mail kann trotzdem angekommen sein.
create or replace function public.antwort_status(antwort uuid) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare a antworten; s submissions; code int; da boolean;
begin
  select * into a from antworten x where x.id = antwort;
  select * into s from submissions x where x.id = a.submission_id;
  if s.id is null or not (is_approved() and anfrage_sichtbar(s.dept, s.team)) then raise exception 'Keine Berechtigung'; end if;
  if a.status <> 'offen' then return a.status; end if;
  select r.status_code, true into code, da from net._http_response r where r.id = a.auftrag;
  if da is null then return 'offen'; end if;
  a.status := case when code between 200 and 299 then 'verschickt' when code between 400 and 499 then 'fehler' else 'unklar' end;
  update antworten x set status = a.status where x.id = antwort;
  return a.status;
end $$;

-- 7) Zwei-Faktor-Anmeldung: Wer sie eingerichtet hat, bekommt erst mit dem Code Zugriff.
--    Alle Regeln laufen über diese drei Funktionen, deshalb gilt es überall, auch an der Oberfläche vorbei.
create or replace function public.zweiter_faktor_ok() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth.jwt()->>'aal', 'aal1') = 'aal2'
      or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified');
$$;
create or replace function public.is_approved() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and approved) and public.zweiter_faktor_ok();
$$;
create or replace function public.can_edit() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and approved and role in ('admin','redaktion')) and public.zweiter_faktor_ok();
$$;
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and approved and role = 'admin') and public.zweiter_faktor_ok();
$$;

drop policy if exists "rechteanfrage stellen" on public.rights_requests;
create policy "rechteanfrage stellen" on public.rights_requests for insert to authenticated
  with check (user_id = auth.uid() and status = 'offen' and public.zweiter_faktor_ok());

-- 8) "Alle Bereiche" ist eine bewusste Auswahl. Ohne Auswahl sieht ein Zugang nichts (Admins immer alles).
--    Nur beim ersten Lauf: Zugänge, die bisher ohne Auswahl alles sahen, behalten das ausdrücklich.
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'alle_bereiche') then
    alter table public.profiles add column alle_bereiche boolean not null default false;
    alter table public.invites add column alle_bereiche boolean not null default false;
    update public.profiles set alle_bereiche = true
      where approved and role <> 'admin' and cardinality(coalesce(scope_depts, '{}')) = 0 and cardinality(coalesce(scope_teams, '{}')) = 0;
  end if;
end $$;
create or replace function public.scope_offen() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select alle_bereiche from profiles where id = auth.uid()), false);
$$;
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare inv public.invites;
begin
  select * into inv from public.invites where lower(email) = lower(new.email);
  insert into public.profiles (id, email, name, phone, funktion, role, approved, scope_depts, scope_teams, alle_bereiche)
  values (new.id, new.email, coalesce(inv.name, new.raw_user_meta_data->>'name', ''), inv.phone, inv.funktion,
    coalesce(inv.role, 'redaktion'), false,  -- nie automatisch: ein Admin schaltet unter "Zugänge" frei
    coalesce(inv.scope_depts, '{}'), coalesce(inv.scope_teams, '{}'), coalesce(inv.alle_bereiche, false))
  on conflict (id) do nothing;
  if inv.email is not null then delete from public.invites where lower(email) = lower(new.email); end if;
  return new;
end $$;

-- 9) Bankdaten liegen getrennt und sind nur für Admins lesbar.
--    Beim Eingang eines Antrags werden sie automatisch abgetrennt, bei der Übernahme kommen sie auch zum Mitglied.
--    Gelöscht werden sie, sobald es weder den Antrag noch das Mitglied gibt.
create table if not exists public.bankdaten (
  id            uuid primary key default gen_random_uuid(),
  submission_id uuid unique references public.submissions(id) on delete set null deferrable initially deferred,
  member_id     uuid unique references public.members(id) on delete set null,
  daten         jsonb not null,
  created_at    timestamptz not null default now()
);
alter table public.bankdaten enable row level security;
revoke all on public.bankdaten from anon, authenticated;
grant select, insert, update, delete on public.bankdaten to authenticated;
drop policy if exists "bankdaten nur admins" on public.bankdaten;
create policy "bankdaten nur admins" on public.bankdaten for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create or replace function public.bankdaten_abtrennen() returns trigger
language plpgsql security definer set search_path = public as $$
declare felder text[] := array['Kontoinhaber', 'IBAN', 'BIC', 'Kreditinstitut', 'SEPA-Mandat']; teil jsonb;
begin
  if new.payload is null or jsonb_typeof(new.payload) <> 'object' or not (new.payload ?| felder)
    or length(new.payload::text) > 10000 then return new; end if; -- zu groß: lehnt die Regel danach ab
  -- Schon vorhandene Kennung: Das Einfügen scheitert ohnehin, bestehende Bankdaten nicht anfassen
  if tg_op = 'INSERT' and exists (select 1 from submissions where id = new.id) then return new; end if;
  select jsonb_object_agg(key, value) into teil from jsonb_each(new.payload) where key = any (felder);
  insert into bankdaten (submission_id, daten) values (new.id, teil)
    on conflict (submission_id) do update set daten = bankdaten.daten || excluded.daten;
  new.payload := new.payload - felder;
  return new;
end $$;
drop trigger if exists bankdaten_abtrennen on public.submissions;
create trigger bankdaten_abtrennen before insert or update of payload on public.submissions
  for each row execute function public.bankdaten_abtrennen();

create or replace function public.bankdaten_mitnehmen() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    if tg_table_name = 'members' then delete from bankdaten where member_id = old.id and submission_id is null;
    else delete from bankdaten where submission_id = old.id and member_id is null; end if;
    return old;
  end if;
  update bankdaten set member_id = new.member_id
    where submission_id = new.id and member_id is null
      and exists (select 1 from members m where m.id = new.member_id)
      and not exists (select 1 from bankdaten b where b.member_id = new.member_id);
  return new;
end $$;
drop trigger if exists bankdaten_uebernahme on public.submissions;
create trigger bankdaten_uebernahme after update of member_id on public.submissions
  for each row when (new.member_id is not null) execute function public.bankdaten_mitnehmen();
drop trigger if exists bankdaten_loeschen on public.submissions;
create trigger bankdaten_loeschen before delete on public.submissions
  for each row execute function public.bankdaten_mitnehmen();

drop trigger if exists bankdaten_loeschen on public.members;
create trigger bankdaten_loeschen before delete on public.members
  for each row execute function public.bankdaten_mitnehmen();

-- Bestehende Anträge: löst das Abtrennen aus
update public.submissions set payload = payload
  where payload ?| array['Kontoinhaber', 'IBAN', 'BIC', 'Kreditinstitut', 'SEPA-Mandat'];

-- 10) Hilfsfunktionen nicht öffentlich aufrufbar
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p where pronamespace = 'public'::regnamespace and prosecdef and proname <> 'rls_auto_enable' loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;
revoke execute on function public.handle_new_user(), public.notify_new_submission(),
  public.bankdaten_abtrennen(), public.bankdaten_mitnehmen() from authenticated;
