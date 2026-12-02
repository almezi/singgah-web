-- supabase/status-hidden.sql — lets a spot have status 'hidden' (v0.2, lane S step S1).
-- Run this FIRST of the v0.2 files (then suggestions.sql, then admin.sql). Safe to re-run.
-- Only the CHECK on spots.status changes. No policy changes: the anon select policy still reads
-- `status = 'approved'` only, so 'hidden' spots are invisible to the public, like pending ones.

do $$
declare
  c record;
begin
  -- schema.sql wrote the status check inline, so Postgres named it itself (normally
  -- `spots_status_check`). Instead of trusting that name, we look up every CHECK on
  -- public.spots that mentions the `status` column and drop it.
  for c in
    select conname
      from pg_constraint
     where conrelid = 'public.spots'::regclass
       and contype = 'c'
       and pg_get_constraintdef(oid) ilike '%status%'
  loop
    execute format('alter table public.spots drop constraint %I', c.conname);
  end loop;
end
$$;

-- Add the new check under a fixed name, so re-running this file finds and replaces it.
alter table public.spots
  add constraint spots_status_check
  check (status in ('approved', 'pending', 'hidden'));
