-- ÖSG Viktoria 08: aktuelle Zugriffsregeln, als letzte Datei ausführen.
-- Ändert nur Regeln und Funktionen, keine gespeicherten Daten. Darf wiederholt werden.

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
  status = 'neu' and note is null and member_id is null
  and length(btrim(name)) between 1 and 250
  and length(email) between 5 and 254 and email ~ '^[^[:space:]@<>"]+@[^[:space:]@<>"]+\.[^[:space:]@<>"]+$'
  and length(coalesce(type, '')) <= 100 and length(coalesce(dept, '')) <= 100 and length(coalesce(team, '')) <= 200
  and length(coalesce(birth, '')) <= 20 and length(coalesce(phone, '')) <= 60 and length(coalesce(message, '')) <= 5000
  and (payload is null or (jsonb_typeof(payload) = 'object' and length(payload::text) <= 10000))
);

-- 3) Abteilungszugänge finden ihre Anfragen (Formular speichert Namen, Rechte nutzen Kurznamen)
create or replace function public.anfrage_sichtbar(d text, t text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or public.scope_offen() or d is null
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

-- 5) Mail nur als Hinweis: keine Bankdaten, Eingaben maskiert, Mailfehler verhindern nie eine Anfrage,
--    höchstens 20 Mails pro Stunde (die Anfragen werden trotzdem gespeichert)
create or replace function public.html_text(x text) returns text language sql immutable set search_path = public as $$
  select replace(replace(replace(replace(replace(left(coalesce(x, ''), 200), '&','&amp;'),'<','&lt;'),'>','&gt;'),'"','&quot;'),'''','&#39;');
$$;
create or replace function public.notify_new_submission() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare cfg jsonb; ist_antrag boolean := coalesce(new.type, '') = 'Mitgliedsantrag'; betreff text;
begin
  begin
    select jsonb_object_agg(key, value) into cfg from private_settings;
    if coalesce(cfg->>'resend_api_key', 'HIER_RESEND_API_KEY_EINSETZEN') = 'HIER_RESEND_API_KEY_EINSETZEN' then return new; end if;
    if (select count(*) from submissions where created_at > now() - interval '1 hour') > 20 then return new; end if;
    betreff := left(regexp_replace((case when ist_antrag then 'Neuer Mitgliedsantrag' else 'Neue Anfrage: ' || coalesce(new.type, 'Website') end)
      || coalesce(' (' || nullif(new.dept, '') || ')', ''), '[[:cntrl:]]', ' ', 'g'), 150);
    perform net.http_post(
      url := 'https://api.resend.com/emails',
      headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || (cfg->>'resend_api_key')),
      body := jsonb_build_object('from', cfg->>'mail_from', 'to', string_to_array(cfg->>'mail_to', ','), 'subject', betreff,
        'html', '<div style="font-family:Arial,sans-serif;font-size:15px"><h2>' || case when ist_antrag then 'Neuer Mitgliedsantrag' else 'Neue Anfrage über die Website' end || '</h2><p>'
          || 'Anliegen: ' || html_text(new.type) || '<br>Abteilung: ' || html_text(coalesce(new.dept, '-')) || '<br>Name: ' || html_text(new.name)
          || '</p><p>Alle Angaben stehen aus Datenschutzgründen nur im <a href="https://oesg08.de/admin.html#anfragen">Admin-Bereich</a>.</p></div>',
        'reply_to', new.email));
  exception when others then raise warning 'Benachrichtigung fehlgeschlagen: %', sqlerrm;
  end;
  return new;
end $$;

-- 6) Hilfsfunktionen nicht öffentlich aufrufbar
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p where pronamespace = 'public'::regnamespace and prosecdef and proname <> 'rls_auto_enable' loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;
revoke execute on function public.handle_new_user(), public.notify_new_submission() from authenticated;
