-- supabase/spam-limits.sql — database-side volume limits for anonymous submissions (security review #2).
-- Run this AFTER suggestions.sql (it needs the spot_suggestions table). Safe to re-run.
--
-- WHAT IT DOES
--   1. New spots:   at most 200 'pending' user spots at the same time (all visitors together).
--   2. Suggestions: at most 300 'pending' suggestions at the same time (all spots together),
--                   and still at most 5 per spot. The per-spot check now runs under a lock, so two
--                   requests arriving at the same moment can no longer both slip past the cap.
--   3. created_at is set by the database on these inserts, so a visitor cannot fake a date to push
--      a spam row to the top of the owner's review list.
--
-- WHY A TRIGGER AND NOT A POLICY
--   A trigger keeps working even if policies.sql or suggestions.sql is re-run later (they drop and
--   re-create their policies). The functions are SECURITY DEFINER because anon cannot SELECT
--   pending rows, so a count done as anon would always say 0 and the limit would never trigger.
--
-- THE TRADE-OFF (read this once)
--   Without logins the database cannot tell visitors apart, so a limit can never be perfect:
--   someone who deliberately fills the limit can block other visitors until you clear the queue.
--   What the limits DO give you: the queue can never grow without bound, and the damage is
--   recoverable. Reject pending spots / dismiss suggestions on /tinjau.html and the slots free up
--   at once. To change a number, edit it below and run this file again.
--   Real protection against a determined attacker needs rate limiting in front of the API
--   (Cloudflare or Vercel) — that is outside the database.

-- ---------------------------------------------------------------------------
-- 1. New user spots: global cap on pending rows.
-- ---------------------------------------------------------------------------
create or replace function public.limit_pending_spots()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  max_pending constant integer := 200;   -- ← change this number to raise or lower the cap
begin
  if new.source = 'user' and new.status = 'pending' then
    -- One lock for all new-spot inserts: the count below cannot go stale while we check it.
    perform pg_advisory_xact_lock(hashtext('singgah_spots_pending_cap'));

    if (select count(*) from public.spots where status = 'pending' and source = 'user') >= max_pending then
      raise exception 'Terlalu banyak spot yang menunggu persetujuan. Coba lagi nanti.'
        using errcode = 'P0001';
    end if;

    new.created_at := now();             -- never trust a date sent by the visitor
  end if;
  return new;
end;
$$;

revoke execute on function public.limit_pending_spots() from public;

drop trigger if exists spots_limit_pending on public.spots;
create trigger spots_limit_pending
  before insert on public.spots
  for each row execute function public.limit_pending_spots();

-- ---------------------------------------------------------------------------
-- 2. Suggestions: global cap + atomic per-spot cap.
-- ---------------------------------------------------------------------------
create or replace function public.limit_pending_suggestions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  max_pending_total constant integer := 300;  -- ← all spots together
  max_pending_per_spot constant integer := 5; -- ← one spot (same number as suggestions.sql)
begin
  if new.status = 'pending' then
    perform pg_advisory_xact_lock(hashtext('singgah_suggestions_pending_cap'));

    if (select count(*) from public.spot_suggestions where status = 'pending') >= max_pending_total then
      raise exception 'Terlalu banyak saran yang menunggu. Coba lagi nanti.'
        using errcode = 'P0001';
    end if;

    if (select count(*) from public.spot_suggestions
         where spot_id = new.spot_id and status = 'pending') >= max_pending_per_spot then
      raise exception 'Spot ini sudah punya banyak saran yang menunggu.'
        using errcode = 'P0001';
    end if;

    new.created_at := now();
  end if;
  return new;
end;
$$;

revoke execute on function public.limit_pending_suggestions() from public;

drop trigger if exists spot_suggestions_limit_pending on public.spot_suggestions;
create trigger spot_suggestions_limit_pending
  before insert on public.spot_suggestions
  for each row execute function public.limit_pending_suggestions();

-- NOTE: seed rows (source 'osm' / 'playbook', status 'approved') are not counted and not limited.
-- The owner's own changes on /tinjau.html are updates and deletes, so these insert triggers never block them.
