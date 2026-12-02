-- supabase/suggestions.sql — creates the spot_suggestions table ("Sarankan perubahan") with RLS.
-- v0.2, lane S steps S2-S5. Run this SECOND of the v0.2 files, after status-hidden.sql.
-- Safe to re-run. Matches docs/api-contract.md §8.5.

-- ---------------------------------------------------------------------------
-- 1. The table. A column left null means "no change suggested for this field".
-- ---------------------------------------------------------------------------
create table if not exists public.spot_suggestions (
  id uuid primary key default gen_random_uuid(),
  spot_id uuid not null references public.spots(id) on delete cascade,
  water text check (water in
    ('kran_mandi','wudhu_only','air_isi','tidak_ada') or water is null),
  hours text check (hours is null or char_length(hours) <= 60),
  bike_parking boolean,
  women_friendly boolean,
  notes text check (notes is null or char_length(notes) <= 300),
  gone boolean not null default false,   -- "Spot ini sudah tidak ada"
  comment text check (comment is null or char_length(comment) <= 300),
  status text not null default 'pending' check (status in ('pending','done')),
  reviewed_at timestamptz,               -- set when the owner applies or dismisses it
  created_at timestamptz not null default now(),
  -- A suggestion must change something (or say the spot is gone).
  constraint spot_suggestions_must_change check (
    gone or water is not null or hours is not null or bike_parking is not null
    or women_friendly is not null or notes is not null
  )
);

-- ---------------------------------------------------------------------------
-- 2. Turn RLS on (hard rule: it always stays on). Safe to re-run.
-- ---------------------------------------------------------------------------
alter table public.spot_suggestions enable row level security;

-- ---------------------------------------------------------------------------
-- 3. Helper: how many pending suggestions does this spot have?
--    Anon has NO select right on spot_suggestions, so a policy cannot count rows itself.
--    This function runs as the table owner (security definer) and returns only a number,
--    never any suggestion text. `search_path = ''` is the usual hardening, so every
--    name inside is schema-qualified.
-- ---------------------------------------------------------------------------
create or replace function public.pending_suggestion_count(p_spot_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
    from public.spot_suggestions
   where spot_id = p_spot_id
     and status = 'pending';
$$;

-- Functions are executable by everyone by default. Only anon needs this one.
revoke execute on function public.pending_suggestion_count(uuid) from public;
revoke execute on function public.pending_suggestion_count(uuid) from authenticated;
grant execute on function public.pending_suggestion_count(uuid) to anon;

-- ---------------------------------------------------------------------------
-- 4. Anon INSERT only. The WITH CHECK is enforced by the database, whatever the client sends:
--      - status must be 'pending' and reviewed_at must be empty (anon cannot pre-mark it done);
--      - the spot must exist AND be 'approved' (anon can read approved spots, so this
--        sub-select works for anon; pending and hidden spots fail);
--      - the spot may have fewer than 5 pending suggestions already (spam cap), so the 6th fails.
-- ---------------------------------------------------------------------------
drop policy if exists "anon_insert_pending_suggestions" on public.spot_suggestions;
create policy "anon_insert_pending_suggestions"
  on public.spot_suggestions
  for insert
  to anon
  with check (
    status = 'pending'
    and reviewed_at is null
    and exists (
      select 1 from public.spots s
       where s.id = spot_id and s.status = 'approved'
    )
    and public.pending_suggestion_count(spot_id) < 5
  );

-- ---------------------------------------------------------------------------
-- 5. DELIBERATE ABSENCE — there is NO anon SELECT, UPDATE or DELETE policy on this table.
--    With RLS on and no policy for an action, PostgreSQL rejects it for anon. Suggestions are
--    never public. The app inserts without `.select()` for the same reason.
--    Owner policies (is_admin()) live in admin.sql, not here. Do not add anon
--    select/update/delete policies without asking the owner.
-- ---------------------------------------------------------------------------
