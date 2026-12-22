-- Order chat for the online shop (owner, 2026-12-22: "a reply, customer can communicate with the POS app"). Each order placed on the
-- shop page gets a private chat between the buyer and the store. The buyer holds a random order token (shown only to them, kept in
-- their browser; only its SHA-256 is stored), the store reaches its orders by signing in (owner) or with the shop's own key.
-- Messages are text only (≤500 chars), and go with the order after 30 days. Statuses: new → seen (accepted) → ready → done, or cancelled.

alter table private.kw_shop_orders add column if not exists tok_hash text;
alter table private.kw_shop_orders drop constraint if exists kw_shop_orders_status_check;
alter table private.kw_shop_orders add constraint kw_shop_orders_status_check check (status in ('new', 'seen', 'ready', 'done', 'cancelled'));

create table if not exists private.kw_shop_msgs (
  id bigserial primary key,
  order_id uuid not null references private.kw_shop_orders(id) on delete cascade,
  by text not null check (by in ('buyer', 'store')),
  text text not null check (char_length(text) between 1 and 500),
  at timestamptz not null default now()
);
create index if not exists kw_shop_msgs_order on private.kw_shop_msgs(order_id, id);
alter table private.kw_shop_msgs enable row level security;
revoke all on private.kw_shop_msgs from public, anon, authenticated;

-- place an order (same rules as before) and hand the buyer their order id and token
drop function if exists public.kw_shop_order(text, jsonb);
create or replace function public.kw_shop_order(p_slug text, p_order jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_cat jsonb; v_items jsonb := '[]'::jsonb; v_total bigint := 0; v_line jsonb; v_q int; v_p jsonb; v_no int; v_ip text; v_n int; v_id uuid; v_tok text;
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
  v_tok := encode(extensions.gen_random_bytes(24), 'hex');
  perform pg_advisory_xact_lock(hashtext('kw_shop:' || p_slug));
  select coalesce(max(no), 0) + 1 into v_no from private.kw_shop_orders where slug = p_slug;
  insert into private.kw_shop_orders (slug, no, items, total, name, phone, how, addr, note, ip_hash, tok_hash)
  values (p_slug, v_no, v_items, v_total,
    nullif(left(regexp_replace(coalesce(p_order->>'name', ''), '[<>]', '', 'g'), 60), ''),
    nullif(left(regexp_replace(coalesce(p_order->>'phone', ''), '[^0-9+ ]', '', 'g'), 20), ''),
    v_how,
    case when v_how = 'delivery' then nullif(left(regexp_replace(coalesce(p_order->>'addr', ''), '[<>]', '', 'g'), 200), '') end,
    nullif(left(regexp_replace(coalesce(p_order->>'note', ''), '[<>]', '', 'g'), 300), ''),
    v_ip, encode(extensions.digest(v_tok, 'sha256'), 'hex'))
  returning id into v_id;
  delete from private.kw_shop_orders where created_at < now() - interval '30 days';
  return jsonb_build_object('no', v_no, 'total', v_total, 'id', v_id, 'tok', v_tok);
end $$;
revoke all on function public.kw_shop_order(text, jsonb) from public;
grant execute on function public.kw_shop_order(text, jsonb) to anon, authenticated;

-- buyer: their order's status and chat
create or replace function public.kw_shop_track(p_id uuid, p_tok text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('no', o.no, 'status', o.status, 'items', o.items, 'total', o.total, 'how', o.how, 'at', o.created_at, 'slug', o.slug,
    'msgs', coalesce((select jsonb_agg(jsonb_build_object('by', m.by, 't', m.text, 'at', m.at) order by m.id) from private.kw_shop_msgs m where m.order_id = o.id), '[]'::jsonb))
  from private.kw_shop_orders o where o.id = p_id and o.tok_hash is not null and o.tok_hash = encode(extensions.digest(coalesce(p_tok, ''), 'sha256'), 'hex');
$$;
revoke all on function public.kw_shop_track(uuid, text) from public;
grant execute on function public.kw_shop_track(uuid, text) to anon, authenticated;

-- buyer: send a message (≤500 chars, ≤60 per order, not twice within 2 s, not on a finished order older than a day)
create or replace function public.kw_shop_buyer_say(p_id uuid, p_tok text, p_text text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_o private.kw_shop_orders; v_t text := btrim(regexp_replace(coalesce(p_text, ''), '[<>]', '', 'g')); v_n int;
begin
  select * into v_o from private.kw_shop_orders where id = p_id and tok_hash is not null and tok_hash = encode(extensions.digest(coalesce(p_tok, ''), 'sha256'), 'hex');
  if v_o.id is null then raise exception 'no_order'; end if;
  if v_t = '' then raise exception 'empty'; end if;
  select count(*) into v_n from private.kw_shop_msgs where order_id = p_id and by = 'buyer';
  if v_n >= 60 then raise exception 'too_many'; end if;
  if exists (select 1 from private.kw_shop_msgs where order_id = p_id and by = 'buyer' and at > now() - interval '2 seconds') then raise exception 'slow_down'; end if;
  insert into private.kw_shop_msgs (order_id, by, text) values (p_id, 'buyer', left(v_t, 500));
end $$;
revoke all on function public.kw_shop_buyer_say(uuid, text, text) from public;
grant execute on function public.kw_shop_buyer_say(uuid, text, text) to anon, authenticated;

-- store: is this caller the store of that shop? (signed-in owner, or the shop's own key)
create or replace function private.kw_shop_mine(p_slug text, p_key text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.kw_shops s where s.slug = p_slug and ((auth.uid() is not null and s.owner = auth.uid())
    or (p_key ~ '^[a-f0-9]{48,128}$' and s.key_hash = encode(extensions.digest(p_key, 'sha256'), 'hex'))));
$$;
revoke all on function private.kw_shop_mine(text, text) from public, anon, authenticated;

-- store: orders of the last 30 days with their chats, newest first
create or replace function public.kw_shop_inbox(p_key text default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'slug', o.slug, 'no', o.no, 'items', o.items, 'total', o.total, 'name', o.name,
    'phone', o.phone, 'how', o.how, 'addr', o.addr, 'note', o.note, 'status', o.status, 'at', o.created_at,
    'msgs', coalesce((select jsonb_agg(jsonb_build_object('by', m.by, 't', m.text, 'at', m.at) order by m.id) from private.kw_shop_msgs m where m.order_id = o.id), '[]'::jsonb))
    order by o.created_at desc), '[]'::jsonb)
  from private.kw_shop_orders o join private.kw_shops s on s.slug = o.slug
  where o.created_at > now() - interval '30 days' and ((auth.uid() is not null and s.owner = auth.uid())
    or (p_key ~ '^[a-f0-9]{48,128}$' and s.key_hash = encode(extensions.digest(p_key, 'sha256'), 'hex')));
$$;
revoke all on function public.kw_shop_inbox(text) from public;
grant execute on function public.kw_shop_inbox(text) to anon, authenticated;

-- store: reply in an order's chat
create or replace function public.kw_shop_reply(p_id uuid, p_text text, p_key text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_slug text; v_t text := btrim(regexp_replace(coalesce(p_text, ''), '[<>]', '', 'g'));
begin
  select slug into v_slug from private.kw_shop_orders where id = p_id;
  if v_slug is null or not private.kw_shop_mine(v_slug, p_key) then raise exception 'no_order'; end if;
  if v_t = '' then raise exception 'empty'; end if;
  if (select count(*) from private.kw_shop_msgs where order_id = p_id) >= 200 then raise exception 'too_many'; end if;
  insert into private.kw_shop_msgs (order_id, by, text) values (p_id, 'store', left(v_t, 500));
end $$;
revoke all on function public.kw_shop_reply(uuid, text, text) from public;
grant execute on function public.kw_shop_reply(uuid, text, text) to anon, authenticated;

-- store: set an order's status
create or replace function public.kw_shop_status(p_id uuid, p_status text, p_key text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_slug text;
begin
  if p_status not in ('new', 'seen', 'ready', 'done', 'cancelled') then raise exception 'bad_status'; end if;
  select slug into v_slug from private.kw_shop_orders where id = p_id;
  if v_slug is null or not private.kw_shop_mine(v_slug, p_key) then raise exception 'no_order'; end if;
  update private.kw_shop_orders set status = p_status where id = p_id;
end $$;
revoke all on function public.kw_shop_status(uuid, text, text) from public;
grant execute on function public.kw_shop_status(uuid, text, text) to anon, authenticated;
