-- Desktop reader (owner's request, 2026-12-14): the Super Admin's own phone can have a Text Scan note read by Gemma 4 on the
-- Super Admin's own computer (the admin terminal with the Gemma 4 desktop kit). Only Super Admin accounts, and only their
-- own jobs: other stores' notes never reach that computer. The photo waits here only until the computer picks it up
-- (it is erased the moment it is taken), the text only until the phone fetches it, and anything left is deleted after
-- 10 minutes. Nothing goes to Claude. Applied as migration desk_reader.
create table if not exists private.kw_desk (uid uuid primary key, seen_at timestamptz not null default now(), reads int not null default 0);
create table if not exists private.kw_desk_jobs (
  id uuid primary key default gen_random_uuid(), uid uuid not null, created_at timestamptz not null default now(),
  status text not null default 'new' check (status in ('new', 'busy', 'done', 'error')),
  prompt text, mime text, image text, result text, done_at timestamptz);
create index if not exists kw_desk_jobs_uid on private.kw_desk_jobs(uid, created_at);
revoke all on private.kw_desk, private.kw_desk_jobs from public, anon, authenticated;

create or replace function private.kw_is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins a where a.user_id = auth.uid()) $$;
revoke execute on function private.kw_is_admin() from public, anon, authenticated;

-- the computer says "I'm here" (every 20 s while the terminal is open with Gemma 4 running)
create or replace function public.kw_desk_beat() returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not private.kw_is_admin() then raise exception 'not allowed'; end if;
  insert into private.kw_desk(uid, seen_at) values (auth.uid(), now()) on conflict (uid) do update set seen_at = now();
  delete from private.kw_desk_jobs where created_at < now() - interval '10 minutes';
  return jsonb_build_object('ok', true, 'reads', (select d.reads from private.kw_desk d where d.uid = auth.uid()));
end $$;

-- the phone asks: is my computer reading now? (false for everyone who isn't a Super Admin)
create or replace function public.kw_desk_state() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('online', private.kw_is_admin() and exists (select 1 from private.kw_desk d
    where d.uid = auth.uid() and d.seen_at > now() - interval '60 seconds')) $$;

-- the phone sends one note photo (JPEG/PNG/WebP, base64, up to ~4 MB) and its reading instruction
create or replace function public.kw_desk_ask(p_prompt text, p_mime text, p_image text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  if not private.kw_is_admin() then raise exception 'not allowed'; end if;
  if not exists (select 1 from private.kw_desk d where d.uid = auth.uid() and d.seen_at > now() - interval '60 seconds') then raise exception 'desk_off'; end if;
  if p_mime not in ('image/jpeg', 'image/png', 'image/webp') or coalesce(length(p_image), 0) = 0 or length(p_image) > 5600000 then raise exception 'image'; end if;
  if coalesce(length(p_prompt), 0) = 0 or length(p_prompt) > 12000 then raise exception 'prompt'; end if;
  delete from private.kw_desk_jobs where created_at < now() - interval '10 minutes';
  if (select count(*) from private.kw_desk_jobs j where j.uid = auth.uid() and j.status in ('new', 'busy')) >= 3 then raise exception 'busy'; end if;
  insert into private.kw_desk_jobs(uid, prompt, mime, image) values (auth.uid(), p_prompt, p_mime, p_image) returning id into v;
  return v;
end $$;

-- the computer takes the oldest waiting note; the photo is erased here as it is handed over
create or replace function public.kw_desk_next() returns jsonb language plpgsql security definer set search_path = '' as $$
declare j private.kw_desk_jobs;
begin
  if not private.kw_is_admin() then raise exception 'not allowed'; end if;
  insert into private.kw_desk(uid, seen_at) values (auth.uid(), now()) on conflict (uid) do update set seen_at = now();
  select * into j from private.kw_desk_jobs k where k.uid = auth.uid() and k.status = 'new' and k.created_at > now() - interval '5 minutes'
    order by k.created_at limit 1 for update skip locked;
  if j.id is null then return null; end if;
  update private.kw_desk_jobs set status = 'busy', image = null, prompt = null where id = j.id;
  return jsonb_build_object('id', j.id, 'prompt', j.prompt, 'mime', j.mime, 'image', j.image);
end $$;

-- the computer sends the text back (text only, up to 20,000 characters)
create or replace function public.kw_desk_done(p_id uuid, p_ok boolean, p_text text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.kw_is_admin() then raise exception 'not allowed'; end if;
  update private.kw_desk_jobs set status = case when p_ok then 'done' else 'error' end, result = left(coalesce(p_text, ''), 20000),
    done_at = now(), image = null, prompt = null where id = p_id and uid = auth.uid() and status = 'busy';
  if p_ok then update private.kw_desk set reads = reads + 1 where uid = auth.uid(); end if;
end $$;

-- the phone collects the text; a finished job is deleted as it is collected
create or replace function public.kw_desk_result(p_id uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare j private.kw_desk_jobs;
begin
  select * into j from private.kw_desk_jobs k where k.id = p_id and k.uid = auth.uid();
  if j.id is null then return jsonb_build_object('status', 'gone'); end if;
  if j.status in ('done', 'error') then delete from private.kw_desk_jobs where id = j.id; end if;
  return jsonb_build_object('status', j.status, 'text', case when j.status = 'done' then j.result end);
end $$;

revoke execute on function public.kw_desk_beat(), public.kw_desk_state(), public.kw_desk_ask(text, text, text), public.kw_desk_next(),
  public.kw_desk_done(uuid, boolean, text), public.kw_desk_result(uuid) from public, anon;
grant execute on function public.kw_desk_beat(), public.kw_desk_state(), public.kw_desk_ask(text, text, text), public.kw_desk_next(),
  public.kw_desk_done(uuid, boolean, text), public.kw_desk_result(uuid) to authenticated;
