-- Dec 5 security pass. Idempotent. No sample rows.
-- Locks privilege columns on profiles, tightens old direct messages,
-- and removes default execute/table grants from anon.

create or replace function public.validate_profile()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.dob is not null and new.dob > (current_date - interval '13 years')::date then
    raise exception 'You must be at least 13 years old' using errcode = 'check_violation';
  end if;
  if new.dob is not null and new.dob < (current_date - interval '80 years')::date then
    raise exception 'Please enter a valid date of birth' using errcode = 'check_violation';
  end if;
  if new.username is not null and lower(new.username) = 'member' then
    raise exception 'Choose a username' using errcode = 'check_violation';
  end if;
  if new.onboarded and (new.display_name is null or new.dob is null or new.username is null) then
    raise exception 'Profile is incomplete' using errcode = 'check_violation';
  end if;
  if new.account_title is not null and lower(new.account_title) in ('founder', 'golden founder') then
    raise exception 'That title is reserved' using errcode = 'check_violation';
  end if;
  if exists (
    select 1 from unnest(new.photos) p
    where p not like new.id::text || '/%' and p not like 'data:%'
  ) then
    raise exception 'Invalid photo path' using errcode = 'check_violation';
  end if;
  if tg_op = 'UPDATE' and new.notification_tabs is distinct from old.notification_tabs then
    if cardinality(new.notification_tabs) <> 4
      or (
        select array_agg(tab order by tab)
        from unnest(new.notification_tabs) as tab
      ) is distinct from array['alerts', 'comments', 'likes', 'replies']::text[]
    then
      raise exception 'Notification tabs must be Comments, Likes, Replies, and Alerts'
        using errcode = 'check_violation';
    end if;
  end if;
  -- A signed-in member cannot grant themselves staff, money, or verification.
  if tg_op = 'UPDATE' and coalesce(auth.role(), '') <> 'service_role' then
    new.is_founder := old.is_founder;
    new.role := old.role;
    new.blue_tick := old.blue_tick;
    new.is_banned := old.is_banned;
    new.kyc_status := old.kyc_status;
    new.earnings_ngn := old.earnings_ngn;
    new.held_ngn := old.held_ngn;
    new.premium_plan := old.premium_plan;
    new.premium_since := old.premium_since;
    new.straight_premium_months := old.straight_premium_months;
    new.straight_active_days := old.straight_active_days;
    new.email := old.email;
  end if;
  return new;
end;
$$;

revoke all on function public.validate_profile() from public, anon, authenticated;

drop policy if exists "dm: send" on public.direct_messages;
create policy "dm: send" on public.direct_messages
  for insert to authenticated
  with check (
    sender = (select auth.uid())
    and public.profile_has_blue_tick(sender)
    and not public.is_blocked_between(sender, recipient)
  );

create or replace function public.age_of(d date)
returns int
language sql
immutable
set search_path = ''
as $$
  select extract(year from age(current_date, d))::int;
$$;

create or replace function public.get_discover_feed(p_limit int default 20)
returns table (
  id uuid, display_name text, age int, gender text, department text,
  level int, bio text, interests text[], photos text[]
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.display_name, public.age_of(p.dob), p.gender, p.department,
         p.level, p.bio, p.interests, p.photos
  from public.profiles me
  join public.profiles p on p.id <> me.id
  where me.id = auth.uid()
    and me.onboarded and not me.is_banned
    and p.onboarded and not p.is_banned
    and p.gender = any (me.interested_in)
    and me.gender = any (p.interested_in)
    and not exists (select 1 from public.swipes s where s.swiper = me.id and s.target = p.id)
    and not public.is_blocked_between(me.id, p.id)
  order by p.last_active desc, random()
  limit least(greatest(p_limit, 1), 50);
$$;

create or replace function public.get_matches()
returns table (
  match_id uuid, matched_at timestamptz, user_id uuid, display_name text,
  age int, department text, level int, bio text, interests text[], photos text[],
  last_message text, last_message_at timestamptz, last_sender uuid
)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.created_at, p.id, p.display_name, public.age_of(p.dob),
         p.department, p.level, p.bio, p.interests, p.photos,
         lm.body, lm.created_at, lm.sender
  from public.matches m
  join public.profiles p
    on p.id = case when m.user_a = auth.uid() then m.user_b else m.user_a end
  left join lateral (
    select body, created_at, sender from public.messages
    where match_id = m.id order by created_at desc limit 1
  ) lm on true
  where auth.uid() in (m.user_a, m.user_b)
    and not p.is_banned
  order by coalesce(lm.created_at, m.created_at) desc;
$$;

create or replace function public.paid_play_payout(stake int, players int)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  gross numeric;
  fee numeric;
  net numeric;
begin
  if stake < 100 or stake > 1000 or stake % 100 <> 0 then
    raise exception 'Stake must be ₦100–₦1,000 in ₦100 steps';
  end if;
  if players < 2 then
    raise exception 'Paid play needs at least 2 players';
  end if;
  gross := stake * players;
  fee := round(gross * 0.01, 2);
  net := gross - fee;
  return jsonb_build_object(
    'gross', gross,
    'faddahy_fee', fee,
    'net', net,
    'organizer', round(net * 0.30, 2),
    'winner', round(net * 0.70, 2)
  );
end;
$$;

do $$
declare
  row record;
begin
  for row in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', row.tablename);
    execute format('revoke all on table public.%I from anon', row.tablename);
  end loop;
end $$;

revoke all on all functions in schema public from public, anon;

grant execute on function public.get_discover_feed(int) to authenticated;
grant execute on function public.get_matches() to authenticated;
grant execute on function public.public_profiles() to authenticated;
grant execute on function public.profiles_for(uuid[]) to authenticated;
grant execute on function public.post_activity(uuid[]) to authenticated;
grant execute on function public.mention_pool() to authenticated;
grant execute on function public.follow_founder() to authenticated;
grant execute on function public.comment_tier(text, boolean) to authenticated;
grant execute on function public.is_blocked_between(uuid, uuid) to authenticated;
grant execute on function public.is_match_member(uuid) to authenticated;
grant execute on function public.profile_has_blue_tick(uuid) to authenticated;
grant execute on function public.age_of(date) to authenticated;
