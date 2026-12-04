-- supabase/confirmations.sql — v0.5.0: per-device "Masih ada ✓" confirmations and a public device count.
-- Run this AFTER trust-fields.sql (see supabase/README.md). Safe to re-run.
-- Decision: OQ-24 (owner approved 2026-12-03). The device token is a random string made by the
-- browser. It is NOT personal data and NOT proof of identity: anyone can forge tokens, so the
-- count is a weak "social" signal. It never approves or publishes anything.

-- 1. Table. RLS on, no policies, no grants: anon and signed-in users cannot read or write it
--    directly. Only the two security definer functions below touch it.
create table if not exists public.spot_confirmations (
  id uuid primary key default gen_random_uuid(),
  spot_id uuid not null references public.spots(id) on delete cascade,
  device_token text not null
    check (char_length(device_token) between 16 and 64 and device_token ~ '^[A-Za-z0-9_-]+$'),
  created_at timestamptz not null default now()
);
create index if not exists spot_confirmations_spot_token_idx
  on public.spot_confirmations (spot_id, device_token, created_at desc);
alter table public.spot_confirmations enable row level security;
revoke all on public.spot_confirmations from anon, authenticated;

-- 2. bump_verified now takes an optional device token. The old one-argument version must go,
--    otherwise PostgREST cannot tell the two apart when the app calls it with one argument.
drop function if exists public.bump_verified(uuid);

create or replace function public.bump_verified(spot_id uuid, device_token text default null)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- No token (old clients): unchanged behaviour, one bump per spot per hour.
  if device_token is null then
    update public.spots
       set last_verified_at = now()
     where id = bump_verified.spot_id
       and status = 'approved'
       and (last_verified_at is null or last_verified_at < now() - interval '1 hour');
    return found;
  end if;

  -- Bad token or unknown / unapproved spot: refuse.
  if char_length(device_token) not between 16 and 64 or device_token !~ '^[A-Za-z0-9_-]+$' then
    return false;
  end if;
  if not exists (
    select 1 from public.spots s where s.id = bump_verified.spot_id and s.status = 'approved'
  ) then
    return false;
  end if;

  -- One device cannot confirm the same spot twice within an hour.
  if exists (
    select 1 from public.spot_confirmations c
     where c.spot_id = bump_verified.spot_id
       and c.device_token = bump_verified.device_token
       and c.created_at > now() - interval '1 hour'
  ) then
    return false;
  end if;

  -- Spam cap: at most 30 confirmations per spot per hour, whatever the tokens are.
  if (
    select count(*) from public.spot_confirmations c
     where c.spot_id = bump_verified.spot_id
       and c.created_at > now() - interval '1 hour'
  ) >= 30 then
    return false;
  end if;

  -- Keep the table small: drop this spot's confirmations older than 90 days.
  delete from public.spot_confirmations c
   where c.spot_id = bump_verified.spot_id
     and c.created_at < now() - interval '90 days';

  insert into public.spot_confirmations (spot_id, device_token)
  values (bump_verified.spot_id, bump_verified.device_token);

  update public.spots set last_verified_at = now() where id = bump_verified.spot_id;
  return true;
end;
$$;

revoke execute on function public.bump_verified(uuid, text) from public;
revoke execute on function public.bump_verified(uuid, text) from authenticated;
grant execute on function public.bump_verified(uuid, text) to anon;

-- 3. Public count: how many different devices confirmed each approved spot in the last 90 days.
--    Returns only numbers, never tokens.
create or replace function public.confirmation_counts()
returns table (spot_id uuid, devices integer)
language sql
stable
security definer
set search_path = ''
as $$
  select c.spot_id, count(distinct c.device_token)::integer
    from public.spot_confirmations c
    join public.spots s on s.id = c.spot_id
   where s.status = 'approved'
     and c.created_at > now() - interval '90 days'
   group by c.spot_id;
$$;

revoke execute on function public.confirmation_counts() from public;
revoke execute on function public.confirmation_counts() from authenticated;
grant execute on function public.confirmation_counts() to anon;
