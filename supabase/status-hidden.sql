-- supabase/status-hidden.sql — lets a spot have status 'hidden' (v0.2, lane S step S1).
-- Run this FIRST of the v0.2 files (then suggestions.sql, then admin.sql). Safe to re-run.
-- Only the CHECK on spots.status changes. No policy changes: the anon select policy still reads
-- `status = 'approved'` only, so 'hidden' spots are invisible to the public, like pending ones.

-- Drop the old check by its fixed name (Postgres names the inline check from schema.sql
-- `spots_status_check`). Dropping by name means a future check that mentions status is left alone.
alter table public.spots drop constraint if exists spots_status_check;

-- Add the new check under a fixed name, so re-running this file finds and replaces it.
alter table public.spots
  add constraint spots_status_check
  check (status in ('approved', 'pending', 'hidden'));
