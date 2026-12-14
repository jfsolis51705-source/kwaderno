-- KELSON reading server (kw-read function): limits and a usage log. The log keeps no photo and no text: only the
-- account, the time, whether it worked, how long it took and the token count. Applied as migration read_server.
create table if not exists private.kw_read_log (
  uid uuid not null, at timestamptz not null default now(), ok boolean, ms int, tokens int, done boolean not null default false);
create index if not exists kw_read_log_uid_at on private.kw_read_log(uid, at);
create index if not exists kw_read_log_at on private.kw_read_log(at);
revoke all on private.kw_read_log from public, anon, authenticated;

-- 40 reads per account per day, 1500 per day for everyone together (keeps the bill bounded).
create or replace function public.kw_read_allowed(p_uid uuid) returns text
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.kw_read_log where at < now() - interval '90 days';
  if (select count(*) from private.kw_read_log where at > now() - interval '1 day') >= 1500 then return 'cap'; end if;
  if (select count(*) from private.kw_read_log where uid = p_uid and at > now() - interval '1 day') >= 40 then return 'limit'; end if;
  insert into private.kw_read_log(uid) values (p_uid);
  return 'ok';
end $$;

create or replace function public.kw_read_done(p_uid uuid, p_ok boolean, p_ms int, p_tokens int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update private.kw_read_log set ok = p_ok, ms = p_ms, tokens = p_tokens, done = true
  where ctid = (select ctid from private.kw_read_log where uid = p_uid and not done order by at desc limit 1);
end $$;

revoke execute on function public.kw_read_allowed(uuid) from public, anon, authenticated;
revoke execute on function public.kw_read_done(uuid, boolean, int, int) from public, anon, authenticated;
grant execute on function public.kw_read_allowed(uuid) to service_role;
grant execute on function public.kw_read_done(uuid, boolean, int, int) to service_role;

-- Super Admin only: reads per day for the last 30 days (no names, no photos).
create or replace function public.kw_read_usage() returns table(day date, reads bigint, ok bigint, accounts bigint, tokens bigint, avg_ms int)
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.admins a where a.user_id = auth.uid()) then raise exception 'not allowed'; end if;
  return query select (l.at at time zone 'Asia/Manila')::date, count(*), count(*) filter (where l.ok), count(distinct l.uid),
    coalesce(sum(l.tokens), 0)::bigint, avg(l.ms)::int
  from private.kw_read_log l where l.at > now() - interval '30 days' group by 1 order by 1 desc;
end $$;
revoke execute on function public.kw_read_usage() from public, anon;
grant execute on function public.kw_read_usage() to authenticated;
