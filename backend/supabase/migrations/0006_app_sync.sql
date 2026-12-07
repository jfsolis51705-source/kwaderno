-- Sync for the downloadable KELSON app (install link and Android app). Applied as migration app_sync.
-- The app keeps every sale, customer and credit record on the phone. What syncs here is the same shared data the
-- online version shares, with the same rules:
--   stores/<store>            the store's summary (what the owner chose to share), plus stores/<store>/questions etc.
--   claims/<store>, reports/<store>   the store's own messages to KELSON
--   mfrview/<store>           what KELSON shows that store (read only for the store)
--   network/*, library/*      what KELSON sends to every store (read only for stores)
--   everything else           Super Admin only (admin/*, visual/*, submissions/*, …)
-- A store id is the phone's own id. An account claims it once; only that account may write it.
-- kw_backup holds an optional backup of the store's records, ENCRYPTED ON THE PHONE with a key made from the
-- owner's password. Only that account can fetch it, and nobody at KELSON can read it, Super Admin included.

create table public.kw_owners (
  sid text primary key check (sid ~ '^[A-Za-z0-9_-]{6,64}$'),
  uid uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index kw_owners_uid on public.kw_owners(uid);

create table public.kw_docs (
  path text primary key check (path ~ '^[A-Za-z0-9_@.:-]+(/[A-Za-z0-9_@.:-]+)*$' and length(path) <= 400),
  top text generated always as (split_part(path, '/', 1)) stored,
  sid text generated always as (case when split_part(path, '/', 1) in ('stores', 'claims', 'reports', 'mfrview') then nullif(split_part(path, '/', 2), '') end) stored,
  data jsonb not null default '{}'::jsonb check (octet_length(data::text) <= 2000000),
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
create index kw_docs_updated on public.kw_docs(updated_at);
create index kw_docs_sid on public.kw_docs(sid);

create table public.kw_backup (
  uid uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  sid text not null,
  salt text not null, iv text not null,
  blob text not null check (length(blob) <= 40000000),
  bytes integer, docs integer,
  updated_at timestamptz not null default now()
);

create or replace function private.kw_owns(s text) returns boolean
language sql stable security definer set search_path = '' as $$
  select s is not null and exists (select 1 from public.kw_owners o where o.sid = s and o.uid = auth.uid());
$$;
revoke execute on function private.kw_owns(text) from public, anon;
grant execute on function private.kw_owns(text) to authenticated;

-- server-side guard on a store's summary: the same filter the app applies, enforced whatever a phone sends
create or replace function private.kw_docs_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare d jsonb := new.data; learn boolean; sales boolean; admin boolean := private.is_admin();
  summary boolean := new.path ~ '^stores/[^/]+$'; -- generated columns are not filled in yet inside a BEFORE trigger
begin
  new.updated_at := now(); new.updated_by := auth.uid();
  if tg_op = 'UPDATE' and not admin and summary
     and coalesce(old.data ? 'deletionRequestedAt', false) then
    raise exception 'sharing stopped: this store asked KELSON to delete its data';
  end if;
  if new.deleted then -- a removal keeps only the deletion request, so that store's phone stays stopped
    new.data := case when tg_op = 'UPDATE' and old.data ? 'deletionRequestedAt' then jsonb_build_object('deletionRequestedAt', old.data->'deletionRequestedAt') else '{}'::jsonb end;
    return new;
  end if;
  if summary then
    learn := coalesce((d->'share'->>'learn')::boolean, false);
    sales := coalesce((d->'share'->>'sales')::boolean, false);
    d := d - 'customerNames' - 'receipts';
    if not sales then
      d := d || jsonb_build_object('mix', null, 'stockValue', null, 'utang', null, 'debtors', null, 'customers', null,
        'days', coalesce((select jsonb_agg(jsonb_build_object('d', x->'d', 'n', x->'n')) from jsonb_array_elements(case when jsonb_typeof(d->'days') = 'array' then d->'days' else '[]' end) x), '[]'),
        'items', coalesce((select jsonb_agg(x - 'r30' - 'cost') from jsonb_array_elements(case when jsonb_typeof(d->'items') = 'array' then d->'items' else '[]' end) x), '[]'),
        'recent', coalesce((select jsonb_agg(x) from jsonb_array_elements(case when jsonb_typeof(d->'recent') = 'array' then d->'recent' else '[]' end) x where x->>'kind' in ('stock', 'product')), '[]'));
      if jsonb_typeof(d->'branchSum') = 'object' then
        d := jsonb_set(d, '{branchSum}', coalesce((select jsonb_object_agg(k, jsonb_build_object('name', v->'name', 'products', v->'products', 'lowStock', v->'lowStock', 'lastActiveAt', v->'lastActiveAt')) from jsonb_each(d->'branchSum') e(k, v)), '{}'));
      end if;
    end if;
    if not learn then
      d := d || jsonb_build_object('items', '[]'::jsonb, 'exp', '[]'::jsonb,
        'recent', coalesce((select jsonb_agg(x) from jsonb_array_elements(case when jsonb_typeof(d->'recent') = 'array' then d->'recent' else '[]' end) x where x->>'kind' not in ('stock', 'product')), '[]'));
    end if;
    new.data := d;
  end if;
  return new;
end $$;
revoke execute on function private.kw_docs_guard() from public, anon, authenticated;
create trigger kw_docs_guard before insert or update on public.kw_docs for each row execute function private.kw_docs_guard();

create or replace function private.kw_backup_touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); new.uid := auth.uid(); return new; end $$;
revoke execute on function private.kw_backup_touch() from public, anon, authenticated;
create trigger kw_backup_touch before insert or update on public.kw_backup for each row execute function private.kw_backup_touch();

alter table public.kw_owners enable row level security;
alter table public.kw_docs enable row level security;
alter table public.kw_backup enable row level security;

create policy kw_owners_read on public.kw_owners for select to authenticated using (uid = (select auth.uid()) or (select private.is_admin()));
create policy kw_owners_claim on public.kw_owners for insert to authenticated with check (uid = (select auth.uid()));

create policy kw_docs_read on public.kw_docs for select to authenticated using (
  (select private.is_admin()) or top in ('network', 'library') or (sid is not null and private.kw_owns(sid)));
create policy kw_docs_insert on public.kw_docs for insert to authenticated with check (
  (select private.is_admin()) or (top in ('stores', 'claims', 'reports') and private.kw_owns(sid)));
create policy kw_docs_update on public.kw_docs for update to authenticated
  using ((select private.is_admin()) or (top in ('stores', 'claims', 'reports') and private.kw_owns(sid)))
  with check ((select private.is_admin()) or (top in ('stores', 'claims', 'reports') and private.kw_owns(sid)));
-- no delete policy: removals are kept as "deleted" markers so every phone learns about them

create policy kw_backup_own on public.kw_backup for all to authenticated using (uid = (select auth.uid())) with check (uid = (select auth.uid()));

revoke all on public.kw_owners, public.kw_docs, public.kw_backup from anon;
grant select, insert on public.kw_owners to authenticated;
grant select, insert, update on public.kw_docs to authenticated;
grant select, insert, update, delete on public.kw_backup to authenticated;

-- who am I: the app asks once after sign-in
create or replace function public.kw_me() returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('uid', auth.uid(), 'admin', private.is_admin(),
    'stores', coalesce((select jsonb_agg(sid order by created_at) from public.kw_owners where uid = auth.uid()), '[]'::jsonb));
$$;
revoke execute on function public.kw_me() from public, anon;
grant execute on function public.kw_me() to authenticated;
