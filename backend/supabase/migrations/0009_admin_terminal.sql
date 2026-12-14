-- Super Admin desktop terminal: the "Claude AI" switch, an overview for the terminal, and a limit for its AI answers.
-- Switch off: the reading server (kw-read) and the terminal's online AI (kw-admin-ai) stop; phones read with their own
-- on-phone KELSON AI and the terminal answers with Gemma 4 on the Super Admin's computer. Applied as migration admin_terminal.
create table if not exists private.kw_settings (id int primary key default 1 check (id = 1), claude_on boolean not null default true,
  changed_at timestamptz not null default now(), changed_by uuid);
insert into private.kw_settings(id) values (1) on conflict do nothing;
revoke all on private.kw_settings from public, anon, authenticated;

create table if not exists private.kw_admin_ai_log (uid uuid not null, at timestamptz not null default now());
create index if not exists kw_admin_ai_log_at on private.kw_admin_ai_log(at);
revoke all on private.kw_admin_ai_log from public, anon, authenticated;

-- any signed-in phone may ask whether online AI is on (so it can say why it reads offline)
create or replace function public.kw_ai_state() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('claude_on', s.claude_on, 'changed_at', s.changed_at) from private.kw_settings s where s.id = 1 $$;
revoke execute on function public.kw_ai_state() from public, anon;
grant execute on function public.kw_ai_state() to authenticated, service_role;

create or replace function public.kw_set_claude(p_on boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.admins a where a.user_id = auth.uid()) then raise exception 'not allowed'; end if;
  update private.kw_settings set claude_on = p_on, changed_at = now(), changed_by = auth.uid() where id = 1;
  return public.kw_ai_state();
end $$;
revoke execute on function public.kw_set_claude(boolean) from public, anon;
grant execute on function public.kw_set_claude(boolean) to authenticated;

-- the terminal's numbers in one call (Super Admin only; counts, no names)
create or replace function public.kw_admin_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.admins a where a.user_id = auth.uid()) then raise exception 'not allowed'; end if;
  return jsonb_build_object(
    'accounts', (select count(*) from auth.users),
    'phones', (select count(*) from public.kw_owners),
    'phones_active_7d', (select count(distinct d.sid) from public.kw_docs d where d.sid is not null and d.updated_at > now() - interval '7 days'),
    'reports_7d', (select count(*) from public.kw_docs d where d.top = 'reports' and d.updated_at > now() - interval '7 days'),
    'hub_stores', (select count(*) from public.stores),
    'credit_waiting', (select count(*) from public.credit_applications c where c.status = 'waiting'),
    'reads_today', (select count(*) from private.kw_read_log l where l.at > now() - interval '1 day'),
    'reads_ok_today', (select count(*) from private.kw_read_log l where l.at > now() - interval '1 day' and l.ok),
    'tokens_30d', (select coalesce(sum(l.tokens), 0) from private.kw_read_log l where l.at > now() - interval '30 days'),
    'claude_on', (select s.claude_on from private.kw_settings s where s.id = 1),
    'at', now());
end $$;
revoke execute on function public.kw_admin_overview() from public, anon;
grant execute on function public.kw_admin_overview() to authenticated;

-- kw-admin-ai: Super Admin only, 300 answers a day, and only while the switch is on
create or replace function public.kw_admin_ai_allowed(p_uid uuid) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.admins a where a.user_id = p_uid) then return 'not_admin'; end if;
  if not (select s.claude_on from private.kw_settings s where s.id = 1) then return 'off'; end if;
  delete from private.kw_admin_ai_log where at < now() - interval '30 days';
  if (select count(*) from private.kw_admin_ai_log where at > now() - interval '1 day') >= 300 then return 'limit'; end if;
  insert into private.kw_admin_ai_log(uid) values (p_uid);
  return 'ok';
end $$;
revoke execute on function public.kw_admin_ai_allowed(uuid) from public, anon, authenticated;
grant execute on function public.kw_admin_ai_allowed(uuid) to service_role;

-- the reading server obeys the switch too
create or replace function public.kw_read_allowed(p_uid uuid) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not (select s.claude_on from private.kw_settings s where s.id = 1) then return 'off'; end if;
  delete from private.kw_read_log where at < now() - interval '90 days';
  if (select count(*) from private.kw_read_log where at > now() - interval '1 day') >= 1500 then return 'cap'; end if;
  if (select count(*) from private.kw_read_log where uid = p_uid and at > now() - interval '1 day') >= 40 then return 'limit'; end if;
  insert into private.kw_read_log(uid) values (p_uid);
  return 'ok';
end $$;
