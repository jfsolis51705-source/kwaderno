-- Live shop link (owner, 2026-12-21): a short, permanent link (shop.html?<slug>) that always shows the store's current
-- products and prices, and sends orders straight into the store's app.
-- Public (anon) can only: read one open shop's catalog, and place an order (prices are taken from the catalog, never from
-- the customer). Only the shop's owner reads its orders. Orders keep the customer's own optional first name, phone and
-- delivery address for 30 days (so the store can confirm and deliver), then they are deleted.

create schema if not exists private;

create table if not exists private.kw_shops (
  slug text primary key check (slug ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  owner uuid not null references auth.users(id) on delete cascade,
  catalog jsonb not null check (octet_length(catalog::text) <= 400000),
  open boolean not null default true,
  updated_at timestamptz not null default now()
);
create index if not exists kw_shops_owner on private.kw_shops(owner);

create table if not exists private.kw_shop_orders (
  id uuid primary key default gen_random_uuid(),
  slug text not null references private.kw_shops(slug) on delete cascade on update cascade,
  no integer not null,
  items jsonb not null,
  total bigint not null,
  name text, phone text, how text, addr text, note text,
  status text not null default 'new' check (status in ('new', 'seen', 'done', 'cancelled')),
  ip_hash text,
  created_at timestamptz not null default now()
);
create index if not exists kw_shop_orders_slug on private.kw_shop_orders(slug, created_at desc);

alter table private.kw_shops enable row level security;
alter table private.kw_shop_orders enable row level security;
revoke all on private.kw_shops, private.kw_shop_orders from public, anon, authenticated;

-- owner: make or update the live shop (one account may hold up to 5 shops, e.g. branches)
create or replace function public.kw_shop_publish(p_slug text, p_catalog jsonb, p_open boolean default true) returns text
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid; v_n int;
begin
  if auth.uid() is null then raise exception 'signed_out'; end if;
  if p_slug !~ '^[a-z0-9][a-z0-9-]{1,39}$' then raise exception 'bad_slug'; end if;
  if jsonb_typeof(p_catalog) <> 'object' or jsonb_typeof(p_catalog->'p') <> 'array' or octet_length(p_catalog::text) > 400000 then raise exception 'bad_catalog'; end if;
  select owner into v_owner from private.kw_shops where slug = p_slug;
  if v_owner is not null and v_owner <> auth.uid() then raise exception 'taken'; end if;
  if v_owner is null then
    select count(*) into v_n from private.kw_shops where owner = auth.uid();
    if v_n >= 5 then raise exception 'too_many'; end if;
  end if;
  insert into private.kw_shops (slug, owner, catalog, open, updated_at) values (p_slug, auth.uid(), p_catalog, coalesce(p_open, true), now())
    on conflict (slug) do update set catalog = excluded.catalog, open = excluded.open, updated_at = now();
  return p_slug;
end $$;
revoke all on function public.kw_shop_publish(text, jsonb, boolean) from public, anon;
grant execute on function public.kw_shop_publish(text, jsonb, boolean) to authenticated;

-- owner: take a live shop down (its orders go with it)
create or replace function public.kw_shop_remove(p_slug text) returns void
language sql security definer set search_path = '' as $$
  delete from private.kw_shops where slug = p_slug and owner = auth.uid();
$$;
revoke all on function public.kw_shop_remove(text) from public, anon;
grant execute on function public.kw_shop_remove(text) to authenticated;

-- anyone: one open shop's catalog (the same public data the packed link carries) plus when it was last updated
create or replace function public.kw_shop_get(p_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select s.catalog || jsonb_build_object('live', s.slug, 'at', s.updated_at) from private.kw_shops s where s.slug = p_slug and s.open;
$$;
revoke all on function public.kw_shop_get(text) from public;
grant execute on function public.kw_shop_get(text) to anon, authenticated;

-- anyone: place an order. p_order = {items: [[name, qty], …], name, phone, how, addr, note}.
-- Prices come from the catalog; unknown products are refused. Limits: 40 lines, 99 each, 10 orders per hour per
-- address per shop, 120 per hour per shop. Orders older than 30 days are deleted here.
create or replace function public.kw_shop_order(p_slug text, p_order jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_cat jsonb; v_items jsonb := '[]'::jsonb; v_total bigint := 0; v_line jsonb; v_q int; v_p jsonb; v_no int; v_ip text; v_n int;
  v_how text := case when p_order->>'how' = 'delivery' then 'delivery' else 'pickup' end;
begin
  select catalog into v_cat from private.kw_shops where slug = p_slug and open;
  if v_cat is null then raise exception 'no_shop'; end if;
  if jsonb_typeof(p_order->'items') <> 'array' or jsonb_array_length(p_order->'items') = 0 or jsonb_array_length(p_order->'items') > 40 then raise exception 'bad_items'; end if;
  v_ip := encode(extensions.digest(coalesce(split_part(current_setting('request.headers', true)::json->>'x-forwarded-for', ',', 1), '') || p_slug, 'sha256'), 'hex');
  select count(*) into v_n from private.kw_shop_orders where slug = p_slug and created_at > now() - interval '1 hour' and ip_hash = v_ip;
  if v_n >= 10 then raise exception 'too_many'; end if;
  select count(*) into v_n from private.kw_shop_orders where slug = p_slug and created_at > now() - interval '1 hour';
  if v_n >= 120 then raise exception 'busy'; end if;
  for v_line in select * from jsonb_array_elements(p_order->'items') loop
    v_q := least(greatest(coalesce((v_line->>1)::int, 0), 0), 99);
    if v_q = 0 then continue; end if;
    select x into v_p from jsonb_array_elements(v_cat->'p') x where x->>0 = v_line->>0 limit 1;
    if v_p is null then raise exception 'unknown_product'; end if;
    v_items := v_items || jsonb_build_array(jsonb_build_array(v_p->>0, v_q, (v_p->>1)::bigint));
    v_total := v_total + v_q * (v_p->>1)::bigint;
  end loop;
  if jsonb_array_length(v_items) = 0 then raise exception 'bad_items'; end if;
  perform pg_advisory_xact_lock(hashtext('kw_shop:' || p_slug));
  select coalesce(max(no), 0) + 1 into v_no from private.kw_shop_orders where slug = p_slug;
  insert into private.kw_shop_orders (slug, no, items, total, name, phone, how, addr, note, ip_hash)
  values (p_slug, v_no, v_items, v_total,
    nullif(left(regexp_replace(coalesce(p_order->>'name', ''), '[<>]', '', 'g'), 60), ''),
    nullif(left(regexp_replace(coalesce(p_order->>'phone', ''), '[^0-9+ ]', '', 'g'), 20), ''),
    v_how,
    case when v_how = 'delivery' then nullif(left(regexp_replace(coalesce(p_order->>'addr', ''), '[<>]', '', 'g'), 200), '') end,
    nullif(left(regexp_replace(coalesce(p_order->>'note', ''), '[<>]', '', 'g'), 300), ''),
    v_ip);
  delete from private.kw_shop_orders where created_at < now() - interval '30 days';
  return jsonb_build_object('no', v_no, 'total', v_total);
end $$;
revoke all on function public.kw_shop_order(text, jsonb) from public;
grant execute on function public.kw_shop_order(text, jsonb) to anon, authenticated;

-- owner: this account's orders of the last 30 days, newest first
create or replace function public.kw_shop_orders() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'slug', o.slug, 'no', o.no, 'items', o.items, 'total', o.total, 'name', o.name,
    'phone', o.phone, 'how', o.how, 'addr', o.addr, 'note', o.note, 'status', o.status, 'at', o.created_at) order by o.created_at desc), '[]'::jsonb)
  from private.kw_shop_orders o join private.kw_shops s on s.slug = o.slug
  where s.owner = auth.uid() and o.created_at > now() - interval '30 days';
$$;
revoke all on function public.kw_shop_orders() from public, anon;
grant execute on function public.kw_shop_orders() to authenticated;

-- owner: mark an order seen, done or cancelled
create or replace function public.kw_shop_order_set(p_id uuid, p_status text) returns void
language sql security definer set search_path = '' as $$
  update private.kw_shop_orders o set status = p_status
  from private.kw_shops s where o.id = p_id and s.slug = o.slug and s.owner = auth.uid() and p_status in ('new', 'seen', 'done', 'cancelled');
$$;
revoke all on function public.kw_shop_order_set(uuid, text) from public, anon;
grant execute on function public.kw_shop_order_set(uuid, text) to authenticated;
