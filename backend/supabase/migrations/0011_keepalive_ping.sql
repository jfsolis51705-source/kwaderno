-- Keep the free project awake: a tiny function anyone may call. It reads no table and returns only true.
create or replace function public.kw_ping() returns boolean language sql stable security invoker set search_path = '' as $$ select true $$;
revoke all on function public.kw_ping() from public;
grant execute on function public.kw_ping() to anon, authenticated;
