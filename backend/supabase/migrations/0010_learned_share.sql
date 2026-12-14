-- KELSON AI learning shared through the Super Admin (applied as migration learned_share).
-- A store's summary may carry "learned": receipt shorthand → product name and utility biller names, which KELSON AI on that
-- phone learned from the owner's own fixes (never account numbers, amounts or customers). It is kept only when the owner
-- chose "Help KELSON learn" (share.learn); otherwise the server drops it, whatever a phone sends. The Super Admin reviews
-- it and approves items into network/learned, which every store's KELSON AI reads.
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
      d := d || jsonb_build_object('items', '[]'::jsonb, 'exp', '[]'::jsonb, 'learned', null,
        'recent', coalesce((select jsonb_agg(x) from jsonb_array_elements(case when jsonb_typeof(d->'recent') = 'array' then d->'recent' else '[]' end) x where x->>'kind' not in ('stock', 'product')), '[]'));
    end if;
    new.data := d;
  end if;
  return new;
end $$;
revoke execute on function private.kw_docs_guard() from public, anon, authenticated;
