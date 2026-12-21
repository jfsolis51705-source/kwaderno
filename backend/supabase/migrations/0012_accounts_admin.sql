-- Accounts for the Super Admin, and password recovery without email (owner's decisions, 2026-12-20).
-- * Sign-up details (name, mobile, store name, kind, country, area) are kept for the Super Admin, who runs the accounts.
--   No OTP and no email check (kw-signup makes the account ready at once). Passwords are never stored here: the sign-in
--   service keeps only its own hash, and nobody at KELSON can read a password.
-- * The Super Admin can delete an account or give it a one-time default password (kw-account function); the owner
--   must choose a new password at the next sign-in (must_change).
-- * Recovery QR: the owner makes a secret QR in Settings (only after the password or the phone's fingerprint / screen lock).
--   Only its SHA-256 is kept here. Scanning it on "Forgot password" lets the owner set a new password; each QR works once.
-- Applied as migration accounts_admin.

create table if not exists private.kw_profiles (
  uid uuid primary key references auth.users(id) on delete cascade,
  full_name text check (length(full_name) <= 80),
  mobile text check (length(mobile) <= 20),
  store_name text check (length(store_name) <= 80),
  biz text check (length(biz) <= 24),
  country text check (country in ('PH', 'ID')),
  area text check (length(area) <= 120),
  must_change boolean not null default false,
  reset_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists private.kw_recovery (
  uid uuid primary key references auth.users(id) on delete cascade,
  hash text not null unique check (hash ~ '^[0-9a-f]{64}$'),
  at timestamptz not null default now()
);
create table if not exists private.kw_recovery_log (ip text not null, ok boolean not null, at timestamptz not null default now());
create index if not exists kw_recovery_log_ip_at on private.kw_recovery_log(ip, at);
revoke all on private.kw_profiles, private.kw_recovery, private.kw_recovery_log from public, anon, authenticated;

-- the sign-up function (service role) saves the details it was given
create or replace function public.kw_profile_put(p_uid uuid, p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.kw_profiles as k (uid, full_name, mobile, store_name, biz, country, area)
  values (p_uid, nullif(left(btrim(p->>'name'), 80), ''), nullif(left(regexp_replace(coalesce(p->>'mobile', ''), '[^0-9+]', '', 'g'), 20), ''),
    nullif(left(btrim(p->>'store'), 80), ''), nullif(left(p->>'biz', 24), ''), case when p->>'country' in ('PH', 'ID') then p->>'country' end,
    nullif(left(btrim(p->>'area'), 120), ''))
  on conflict (uid) do update set full_name = coalesce(excluded.full_name, k.full_name), mobile = coalesce(excluded.mobile, k.mobile),
    store_name = coalesce(excluded.store_name, k.store_name), biz = coalesce(excluded.biz, k.biz), country = coalesce(excluded.country, k.country),
    area = coalesce(excluded.area, k.area), updated_at = now();
end $$;
revoke execute on function public.kw_profile_put(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.kw_profile_put(uuid, jsonb) to service_role;

-- a signed-in owner updates their own details (Settings)
create or replace function public.kw_profile_set(p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'signed out'; end if;
  perform public.kw_profile_put(auth.uid(), p);
end $$;
revoke execute on function public.kw_profile_set(jsonb) from public, anon;
grant execute on function public.kw_profile_set(jsonb) to authenticated;

-- who am I: now also says when a new password must be chosen (after a Super Admin default password) and if a recovery QR exists
create or replace function public.kw_me() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('uid', auth.uid(), 'admin', private.is_admin(),
    'stores', coalesce((select jsonb_agg(sid order by created_at) from public.kw_owners where uid = auth.uid()), '[]'::jsonb),
    'must_change', coalesce((select must_change from private.kw_profiles where uid = auth.uid()), false),
    'recovery_at', (select at from private.kw_recovery where uid = auth.uid()));
$$;
revoke execute on function public.kw_me() from public, anon;
grant execute on function public.kw_me() to authenticated;

-- the owner chose their own password: the reset mark goes
create or replace function public.kw_pw_changed() returns void language sql security definer set search_path = '' as $$
  update private.kw_profiles set must_change = false, updated_at = now() where uid = auth.uid();
$$;
revoke execute on function public.kw_pw_changed() from public, anon;
grant execute on function public.kw_pw_changed() to authenticated;

-- a new recovery QR (the phone sends only the SHA-256 of the secret); the old one stops working
create or replace function public.kw_recovery_set(p_hash text) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare t timestamptz := now();
begin
  if auth.uid() is null then raise exception 'signed out'; end if;
  if p_hash !~ '^[0-9a-f]{64}$' then raise exception 'bad hash'; end if;
  insert into private.kw_recovery (uid, hash, at) values (auth.uid(), p_hash, t)
  on conflict (uid) do update set hash = excluded.hash, at = t;
  return t;
end $$;
revoke execute on function public.kw_recovery_set(text) from public, anon;
grant execute on function public.kw_recovery_set(text) to authenticated;

-- the kw-account function (service role) uses a scanned QR: 10 wrong tries per hour per network address; a QR works once
create or replace function public.kw_recovery_use(p_hash text, p_ip text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid;
begin
  delete from private.kw_recovery_log where at < now() - interval '1 day';
  if (select count(*) from private.kw_recovery_log where ip = p_ip and not ok and at > now() - interval '1 hour') >= 10 then return jsonb_build_object('error', 'too_many'); end if;
  delete from private.kw_recovery where hash = p_hash returning uid into u;
  insert into private.kw_recovery_log (ip, ok) values (p_ip, u is not null);
  if u is null then return jsonb_build_object('error', 'unknown'); end if;
  update private.kw_profiles set must_change = false, updated_at = now() where uid = u;
  return jsonb_build_object('uid', u, 'email', (select email from auth.users where id = u));
end $$;
revoke execute on function public.kw_recovery_use(text, text) from public, anon, authenticated;
grant execute on function public.kw_recovery_use(text, text) to service_role;

-- Super Admin: every account with its sign-up details and linked phones (no passwords: there are none to show)
create or replace function public.kw_admin_accounts() returns table (uid uuid, email text, created_at timestamptz, last_sign_in_at timestamptz,
  full_name text, mobile text, store_name text, biz text, country text, area text, must_change boolean, reset_at timestamptz,
  recovery_at timestamptz, is_admin boolean, stores jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  return query select u.id, u.email::text, u.created_at, u.last_sign_in_at, p.full_name, p.mobile, p.store_name, p.biz, p.country, p.area,
    coalesce(p.must_change, false), p.reset_at, r.at, exists (select 1 from public.admins a where a.user_id = u.id),
    coalesce((select jsonb_agg(o.sid order by o.created_at) from public.kw_owners o where o.uid = u.id), '[]'::jsonb)
  from auth.users u left join private.kw_profiles p on p.uid = u.id left join private.kw_recovery r on r.uid = u.id
  order by u.created_at desc limit 5000;
end $$;
revoke execute on function public.kw_admin_accounts() from public, anon;
grant execute on function public.kw_admin_accounts() to authenticated;

-- the kw-account function (service role), for a Super Admin: forget an account's synced data before the account is deleted,
-- and mark a default password (the owner must change it)
create or replace function public.kw_admin_forget(p_uid uuid) returns void language sql security definer set search_path = '' as $$
  delete from public.kw_docs where sid in (select sid from public.kw_owners where uid = p_uid);
$$;
revoke execute on function public.kw_admin_forget(uuid) from public, anon, authenticated;
grant execute on function public.kw_admin_forget(uuid) to service_role;
create or replace function public.kw_admin_mark_reset(p_uid uuid) returns void language sql security definer set search_path = '' as $$
  insert into private.kw_profiles (uid, must_change, reset_at) values (p_uid, true, now())
  on conflict (uid) do update set must_change = true, reset_at = now(), updated_at = now();
  delete from private.kw_recovery where uid = p_uid;
$$;
revoke execute on function public.kw_admin_mark_reset(uuid) from public, anon, authenticated;
grant execute on function public.kw_admin_mark_reset(uuid) to service_role;
