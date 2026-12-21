-- Short shop links without signing in (owner, 2026-12-21: "make it real time ... without that"): the app saves the shop list
-- with the store's own random key (kept in the store's own data, never in code). Only the same key can change that link.
-- The list is the same public data the long link already carries. Limits: 3 new shops per address per day, 3000 keyed shops in all.
alter table private.kw_shops alter column owner drop not null;
alter table private.kw_shops add column if not exists key_hash text;
alter table private.kw_shops add column if not exists ip_hash text;
alter table private.kw_shops add column if not exists created_at timestamptz not null default now();
alter table private.kw_shops drop constraint if exists kw_shops_owner_or_key;
alter table private.kw_shops add constraint kw_shops_owner_or_key check (owner is not null or key_hash is not null);
create index if not exists kw_shops_ip on private.kw_shops(ip_hash, created_at);

create or replace function public.kw_shop_publish_key(p_slug text, p_catalog jsonb, p_key text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_key text; v_hash text; v_ip text; v_n int;
begin
  if p_key is null or p_key !~ '^[a-f0-9]{48,128}$' then raise exception 'bad_key'; end if;
  if p_slug !~ '^[a-z0-9][a-z0-9-]{1,39}$' then raise exception 'bad_slug'; end if;
  if jsonb_typeof(p_catalog) <> 'object' or jsonb_typeof(p_catalog->'p') <> 'array' or octet_length(p_catalog::text) > 400000 then raise exception 'bad_catalog'; end if;
  v_hash := encode(extensions.digest(p_key, 'sha256'), 'hex');
  perform pg_advisory_xact_lock(hashtext('kw_shop:' || p_slug));
  select key_hash into v_key from private.kw_shops where slug = p_slug;
  if found then
    if v_key is distinct from v_hash then raise exception 'taken'; end if;
    update private.kw_shops set catalog = p_catalog, open = true, updated_at = now() where slug = p_slug;
    return p_slug;
  end if;
  v_ip := encode(extensions.digest(coalesce(split_part(current_setting('request.headers', true)::json->>'x-forwarded-for', ',', 1), ''), 'sha256'), 'hex');
  select count(*) into v_n from private.kw_shops where ip_hash = v_ip and created_at > now() - interval '1 day';
  if v_n >= 3 then raise exception 'too_many'; end if;
  select count(*) into v_n from private.kw_shops where key_hash = v_hash;
  if v_n >= 5 then raise exception 'too_many'; end if;
  select count(*) into v_n from private.kw_shops where owner is null;
  if v_n >= 3000 then raise exception 'full'; end if;
  insert into private.kw_shops (slug, owner, key_hash, ip_hash, catalog, open, updated_at) values (p_slug, null, v_hash, v_ip, p_catalog, true, now());
  return p_slug;
end $$;
revoke all on function public.kw_shop_publish_key(text, jsonb, text) from public;
grant execute on function public.kw_shop_publish_key(text, jsonb, text) to anon, authenticated;

-- the signed-in way must not take over a link saved with a key (owner null): treat it as taken
create or replace function public.kw_shop_publish(p_slug text, p_catalog jsonb, p_open boolean default true) returns text
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid; v_found boolean; v_n int;
begin
  if auth.uid() is null then raise exception 'signed_out'; end if;
  if p_slug !~ '^[a-z0-9][a-z0-9-]{1,39}$' then raise exception 'bad_slug'; end if;
  if jsonb_typeof(p_catalog) <> 'object' or jsonb_typeof(p_catalog->'p') <> 'array' or octet_length(p_catalog::text) > 400000 then raise exception 'bad_catalog'; end if;
  perform pg_advisory_xact_lock(hashtext('kw_shop:' || p_slug));
  select owner, true into v_owner, v_found from private.kw_shops where slug = p_slug;
  if v_found and v_owner is distinct from auth.uid() then raise exception 'taken'; end if;
  if not coalesce(v_found, false) then
    select count(*) into v_n from private.kw_shops where owner = auth.uid();
    if v_n >= 5 then raise exception 'too_many'; end if;
    insert into private.kw_shops (slug, owner, catalog, open, updated_at) values (p_slug, auth.uid(), p_catalog, coalesce(p_open, true), now());
  else
    update private.kw_shops set catalog = p_catalog, open = coalesce(p_open, true), updated_at = now() where slug = p_slug;
  end if;
  return p_slug;
end $$;
revoke all on function public.kw_shop_publish(text, jsonb, boolean) from public, anon;
grant execute on function public.kw_shop_publish(text, jsonb, boolean) to authenticated;
