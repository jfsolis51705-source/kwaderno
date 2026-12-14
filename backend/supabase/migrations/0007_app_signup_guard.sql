-- Guard for the kw-signup function: 10 new accounts per hour per network address, and Super Admin emails refused
-- (those confirm by email). Only the service role (the function) can call it. Applied as migration app_signup_guard.
create table if not exists private.kw_signup_log (ip text not null, at timestamptz not null default now());
create index if not exists kw_signup_log_ip_at on private.kw_signup_log(ip, at);
revoke all on private.kw_signup_log from public, anon, authenticated;

create or replace function public.kw_signup_allowed(p_ip text, p_email text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from private.admin_emails e where e.email = lower(p_email)) then return 'admin'; end if;
  delete from private.kw_signup_log where at < now() - interval '1 day';
  if (select count(*) from private.kw_signup_log where ip = p_ip and at > now() - interval '1 hour') >= 10 then return 'limit'; end if;
  insert into private.kw_signup_log(ip) values (p_ip);
  return 'ok';
end $$;
revoke execute on function public.kw_signup_allowed(text, text) from public, anon, authenticated;
grant execute on function public.kw_signup_allowed(text, text) to service_role;
