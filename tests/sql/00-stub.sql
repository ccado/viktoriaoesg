-- Nachbau der Supabase-Umgebung, nur für die Tests
do $$ begin create role anon nologin; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;
create schema auth; create schema storage; create schema extensions; create schema net;
create table auth.users(id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}', email_confirmed_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid',true),'')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('aal', coalesce(nullif(current_setting('request.aal',true),''),'aal1')) $$;
create table auth.mfa_factors(id uuid primary key default gen_random_uuid(), user_id uuid, status text);
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text,owner_id text default auth.uid()::text);
alter table storage.objects enable row level security;
create table net.sent(body jsonb); create sequence net.nr;
create function net.http_post(url text, headers jsonb, body jsonb, timeout_milliseconds int default 5000) returns bigint language sql security definer as $$ insert into net.sent values(body); select nextval('net.nr') $$;
grant usage on schema public,auth,storage,net to anon,authenticated;
grant all on storage.objects to anon,authenticated;
alter default privileges in schema public grant all on tables to anon,authenticated;
create table net._http_response(id bigint, status_code int, error_msg text);
