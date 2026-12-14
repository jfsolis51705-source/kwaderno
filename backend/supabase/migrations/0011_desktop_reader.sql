-- Super Admin desktop reader (owner's request, 2026-12-14): a phone's photo goes to the kw-read function, which hands it
-- to the Super Admin terminal open on the owner's computer; Gemma 4 there reads it and the text goes back to the phone.
-- The photo waits here only until it is read (then it is wiped), and every job is deleted after 10 minutes.
-- Applied as migration desktop_reader.
alter table private.kw_settings add column if not exists desktop_seen_at timestamptz;

create table if not exists private.kw_read_jobs (
  id uuid primary key default gen_random_uuid(), uid uuid not null, at timestamptz not null default now(),
  kind text not null default '', prompt text not null, json boolean not null default false, images jsonb,
  status text not null default 'waiting' check (status in ('waiting', 'reading', 'done', 'failed')),
  text text, truncated boolean not null default false, taken_at timestamptz, done_at timestamptz);
create index if not exists kw_read_jobs_wait on private.kw_read_jobs(status, at);
revoke all on private.kw_read_jobs from public, anon, authenticated;

-- the reading server (service role) only
create or replace function public.kw_desktop_online() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select s.desktop_seen_at > now() - interval '40 seconds' from private.kw_settings s where s.id = 1), false) $$;

create or replace function public.kw_job_add(p_uid uuid, p_kind text, p_prompt text, p_json boolean, p_images jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  delete from private.kw_read_jobs where at < now() - interval '10 minutes';
  insert into private.kw_read_jobs(uid, kind, prompt, json, images) values (p_uid, coalesce(p_kind, ''), p_prompt, coalesce(p_json, false), p_images)
  returning id into v;
  return v;
end $$;

create or replace function public.kw_job_get(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('status', j.status, 'text', j.text, 'truncated', j.truncated) from private.kw_read_jobs j where j.id = p_id $$;

create or replace function public.kw_job_drop(p_id uuid) returns void
language sql security definer set search_path = '' as $$ delete from private.kw_read_jobs where id = p_id $$;

revoke execute on function public.kw_desktop_online() from public, anon, authenticated;
revoke execute on function public.kw_job_add(uuid, text, text, boolean, jsonb) from public, anon, authenticated;
revoke execute on function public.kw_job_get(uuid) from public, anon, authenticated;
revoke execute on function public.kw_job_drop(uuid) from public, anon, authenticated;
grant execute on function public.kw_desktop_online() to service_role;
grant execute on function public.kw_job_add(uuid, text, text, boolean, jsonb) to service_role;
grant execute on function public.kw_job_get(uuid) to service_role;
grant execute on function public.kw_job_drop(uuid) to service_role;

-- the Super Admin terminal only: "I'm here" + take the oldest waiting photo (if any)
create or replace function public.kw_desktop_take() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare j private.kw_read_jobs;
begin
  if not exists (select 1 from public.admins a where a.user_id = auth.uid()) then raise exception 'not allowed'; end if;
  update private.kw_settings set desktop_seen_at = now() where id = 1;
  update private.kw_read_jobs set status = 'reading', taken_at = now()
  where id = (select id from private.kw_read_jobs where status = 'waiting' and at > now() - interval '2 minutes'
              order by at limit 1 for update skip locked)
  returning * into j;
  if j.id is null then return null; end if;
  return jsonb_build_object('id', j.id, 'kind', j.kind, 'prompt', j.prompt, 'json', j.json, 'images', j.images);
end $$;

create or replace function public.kw_desktop_done(p_id uuid, p_ok boolean, p_text text, p_truncated boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.admins a where a.user_id = auth.uid()) then raise exception 'not allowed'; end if;
  update private.kw_read_jobs set status = case when p_ok then 'done' else 'failed' end, text = left(coalesce(p_text, ''), 60000),
    truncated = coalesce(p_truncated, false), images = null, done_at = now()
  where id = p_id and status = 'reading';
end $$;

-- "I'm leaving": the terminal stops reading (paused or closed), so phones stop waiting for it at once
create or replace function public.kw_desktop_bye() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.admins a where a.user_id = auth.uid()) then raise exception 'not allowed'; end if;
  update private.kw_settings set desktop_seen_at = null where id = 1;
end $$;

revoke execute on function public.kw_desktop_take() from public, anon;
revoke execute on function public.kw_desktop_done(uuid, boolean, text, boolean) from public, anon;
revoke execute on function public.kw_desktop_bye() from public, anon;
grant execute on function public.kw_desktop_take() to authenticated;
grant execute on function public.kw_desktop_done(uuid, boolean, text, boolean) to authenticated;
grant execute on function public.kw_desktop_bye() to authenticated;

-- the Claude AI switch stops Claude only: Gemma 4 readers (the desktop and KELSON's Space) keep reading with it off
create or replace function public.kw_read_allowed(p_uid uuid, p_claude boolean) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if p_claude and not (select s.claude_on from private.kw_settings s where s.id = 1) then return 'off'; end if;
  delete from private.kw_read_log where at < now() - interval '90 days';
  if (select count(*) from private.kw_read_log where at > now() - interval '1 day') >= 1500 then return 'cap'; end if;
  if (select count(*) from private.kw_read_log where uid = p_uid and at > now() - interval '1 day') >= 40 then return 'limit'; end if;
  insert into private.kw_read_log(uid) values (p_uid);
  return 'ok';
end $$;
revoke execute on function public.kw_read_allowed(uuid, boolean) from public, anon, authenticated;
grant execute on function public.kw_read_allowed(uuid, boolean) to service_role;

-- the overview shows whether the desktop reader is on
create or replace function public.kw_ai_state() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('claude_on', s.claude_on, 'changed_at', s.changed_at,
    'desktop_on', coalesce(s.desktop_seen_at > now() - interval '40 seconds', false)) from private.kw_settings s where s.id = 1 $$;
