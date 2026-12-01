-- 1 Dec 2026. Founder admin, usernames, mentions, fundraiser images,
-- 18+ teasers, and a smaller feed query. Run this in the Supabase SQL editor.
-- The app does not apply it to production by itself.

alter table public.profiles add column if not exists account_title text;
alter table public.profiles drop constraint if exists profiles_account_title_check;
alter table public.profiles add constraint profiles_account_title_check
  check (
    account_title is null
    or (
      char_length(account_title) between 2 and 24
      and lower(account_title) not in ('founder', 'golden founder')
    )
  );

alter table public.fundraisers add column if not exists images text[] not null default '{}';
alter table public.fundraisers drop constraint if exists fundraisers_images_count;
alter table public.fundraisers add constraint fundraisers_images_count
  check (cardinality(images) between 0 and 4);

create table if not exists public.creator_teasers (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  images text[] not null default '{}',
  video_path text,
  attested boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint creator_teasers_images_count check (cardinality(images) between 0 and 4),
  constraint creator_teasers_has_file check (cardinality(images) > 0 or video_path is not null),
  constraint creator_teasers_attested check (attested)
);

alter table public.creator_teasers enable row level security;
drop policy if exists "teasers: adults read" on public.creator_teasers;
create policy "teasers: adults read" on public.creator_teasers
  for select to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.dob is not null
        and p.dob <= (current_date - interval '18 years')
    )
  );
drop policy if exists "teasers: adult writes own" on public.creator_teasers;
create policy "teasers: adult writes own" on public.creator_teasers
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and attested
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.dob is not null
        and p.dob <= (current_date - interval '18 years')
    )
  );
drop policy if exists "teasers: adult updates own" on public.creator_teasers;
create policy "teasers: adult updates own" on public.creator_teasers
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and attested);
grant select, insert, update on public.creator_teasers to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('fundraiser-images', 'fundraiser-images', true, 1048576, array['image/jpeg', 'image/png', 'image/webp']),
  ('teasers', 'teasers', true, 8388608, array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "fundraiser images: upload own" on storage.objects;
create policy "fundraiser images: upload own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'fundraiser-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "fundraiser images: public read" on storage.objects;
create policy "fundraiser images: public read" on storage.objects
  for select to public
  using (bucket_id = 'fundraiser-images');
drop policy if exists "teasers: upload own" on storage.objects;
create policy "teasers: upload own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'teasers' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "teasers: public read" on storage.objects;
create policy "teasers: public read" on storage.objects
  for select to public
  using (bucket_id = 'teasers');

-- A username is required before the account follows anyone or appears in a list.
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
  return new;
end;
$$;

create or replace function public.auto_follow_founder()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  founder uuid;
begin
  if new.username is null or lower(new.username) = 'member' or not new.onboarded then
    return new;
  end if;
  select id into founder
  from public.profiles
  where is_founder and id <> new.id
  order by created_at
  limit 1;
  if founder is null then
    select id into founder
    from public.profiles
    where username = 'yagyok' and id <> new.id
    limit 1;
  end if;
  if founder is not null then
    insert into public.follows (follower_id, following_id)
    values (new.id, founder)
    on conflict do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists auto_follow_founder on public.profiles;
create trigger auto_follow_founder
  after insert or update of username, onboarded on public.profiles
  for each row execute function public.auto_follow_founder();

create or replace function public.backfill_founder_follows()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_founder and (tg_op = 'INSERT' or coalesce(old.is_founder, false) = false) then
    insert into public.follows (follower_id, following_id)
    select p.id, new.id
    from public.profiles p
    where p.id <> new.id
      and p.onboarded
      and p.username is not null
      and lower(p.username) <> 'member'
    on conflict do nothing;
  elsif new.username = 'yagyok' and (tg_op = 'INSERT' or old.username is distinct from new.username) then
    insert into public.follows (follower_id, following_id)
    select p.id, new.id
    from public.profiles p
    where p.id <> new.id
      and p.onboarded
      and p.username is not null
      and lower(p.username) <> 'member'
    on conflict do nothing;
  end if;
  return new;
end;
$$;

delete from public.follows f
using public.profiles p
where f.follower_id = p.id
  and (
    p.username is null
    or not p.onboarded
    or lower(p.username) = 'member'
  );

drop function if exists public.public_profiles();
create or replace function public.public_profiles()
returns table (
  id uuid,
  username text,
  display_name text,
  bio text,
  photos text[],
  blue_tick boolean,
  is_founder boolean,
  account_title text,
  region text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.username, p.display_name, p.bio, p.photos, p.blue_tick, p.is_founder, p.account_title, p.region, p.created_at
  from public.profiles p
  where p.onboarded
    and p.username is not null
    and lower(p.username) <> 'member'
    and not p.is_banned
    and (select auth.uid()) is not null;
$$;
revoke all on function public.public_profiles() from public, anon;
grant execute on function public.public_profiles() to authenticated;

create or replace function public.profiles_for(ids uuid[])
returns table (
  id uuid,
  username text,
  display_name text,
  bio text,
  photos text[],
  blue_tick boolean,
  is_founder boolean,
  account_title text,
  region text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.username, p.display_name, p.bio, p.photos, p.blue_tick, p.is_founder, p.account_title, p.region, p.created_at
  from public.profiles p
  where p.id = any(ids)
    and p.onboarded
    and p.username is not null
    and lower(p.username) <> 'member'
    and not p.is_banned
    and (select auth.uid()) is not null;
$$;
revoke all on function public.profiles_for(uuid[]) from public, anon;
grant execute on function public.profiles_for(uuid[]) to authenticated;

create or replace function public.post_activity(ids uuid[])
returns table (
  post_id uuid,
  likes int,
  dislikes int,
  comments int,
  views int,
  shares int,
  liked boolean,
  disliked boolean,
  bookmarked boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.id,
    (select count(*)::int from public.post_likes l where l.post_id = p.id),
    (select count(*)::int from public.post_dislikes d where d.post_id = p.id),
    (select count(*)::int from public.post_comments c where c.post_id = p.id),
    (select count(*)::int from public.post_views v where v.post_id = p.id),
    (select count(*)::int from public.post_shares s where s.post_id = p.id),
    exists (select 1 from public.post_likes l where l.post_id = p.id and l.user_id = (select auth.uid())),
    exists (select 1 from public.post_dislikes d where d.post_id = p.id and d.user_id = (select auth.uid())),
    exists (select 1 from public.bookmarks b where b.post_id = p.id and b.user_id = (select auth.uid()))
  from unnest(ids) as p(id)
  where (select auth.uid()) is not null;
$$;
revoke all on function public.post_activity(uuid[]) from public, anon;
grant execute on function public.post_activity(uuid[]) to authenticated;

create or replace function public.mention_pool()
returns table (
  id uuid,
  username text,
  display_name text,
  followed boolean,
  celeb boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select (select auth.uid()) as id),
  followed as (
    select f.following_id as id
    from public.follows f
    where f.follower_id = (select id from me)
  ),
  interacted as (
    select distinct p.author_id as id
    from public.posts p
    where p.author_id is not null
      and p.author_id <> (select id from me)
      and (
        exists (select 1 from public.post_likes l where l.post_id = p.id and l.user_id = (select id from me))
        or exists (select 1 from public.post_comments c where c.post_id = p.id and c.author_id = (select id from me))
        or exists (select 1 from public.bookmarks b where b.post_id = p.id and b.user_id = (select id from me))
        or exists (select 1 from public.post_views v where v.post_id = p.id and v.user_id = (select id from me))
      )
  )
  select
    pr.id,
    pr.username,
    pr.display_name,
    pr.id in (select id from followed),
    (
      pr.id in (select id from interacted)
      and (pr.blue_tick or pr.is_founder or pr.account_title is not null)
    )
  from public.profiles pr
  where pr.onboarded
    and pr.username is not null
    and lower(pr.username) <> 'member'
    and not pr.is_banned
    and pr.id <> (select id from me)
    and (
      pr.id in (select id from followed)
      or (
        pr.id in (select id from interacted)
        and (pr.blue_tick or pr.is_founder or pr.account_title is not null)
      )
    );
$$;
revoke all on function public.mention_pool() from public, anon;
grant execute on function public.mention_pool() to authenticated;

create or replace function public.notify_mentions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  name text;
  mentioned uuid;
begin
  if new.body is null then
    return new;
  end if;
  for name in
    select distinct lower(match[1])
    from regexp_matches(new.body, '@([a-zA-Z0-9_]{3,20})', 'g') as matches(match)
  loop
    if name = 'member' then
      continue;
    end if;
    select id into mentioned
    from public.profiles
    where lower(username) = name
      and onboarded
      and id <> new.author_id
    limit 1;
    if mentioned is not null then
      insert into public.notifications (user_id, kind, title, body, href, actor_id, post_id)
      values (
        mentioned,
        'alert',
        'You were tagged',
        left(new.body, 180),
        '/post/' || new.id::text,
        new.author_id,
        new.id
      );
    end if;
  end loop;
  return new;
end;
$$;

drop trigger if exists notify_mentions on public.posts;
create trigger notify_mentions
  after insert on public.posts
  for each row execute function public.notify_mentions();
