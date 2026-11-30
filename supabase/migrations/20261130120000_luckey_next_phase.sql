-- =====================================================================
-- Luckey next phase
-- Idempotent. Safe to re-run in the SQL editor after the MVP migrations.
-- Adds founder identity, notifications, bookmarks, marketplace, fundraisers,
-- founder-authored ads, and removes known seeded demo accounts.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Founder flag and notification tab order
-- ---------------------------------------------------------------------
alter table public.profiles add column if not exists is_founder boolean not null default false;
alter table public.profiles
  add column if not exists notification_tabs text[] not null
  default array['comments', 'likes', 'replies', 'alerts'];

create index if not exists profiles_founder_idx on public.profiles (id) where is_founder;

-- Mark @yagyok and the founder mailbox. Add another founder address in this
-- list if the live admin signs in with a different email, then re-run.
update public.profiles
set is_founder = true,
    role = 'founder'
where is_founder = false
  and (
    lower(username) = 'yagyok'
    or lower(email) in ('yagyok@gmail.com')
  );

grant update (notification_tabs) on public.profiles to authenticated;

-- Accounts can be 13+. Dating and transactional 18+ rooms are gated in the app.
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
  if new.onboarded and (new.display_name is null or new.dob is null or new.username is null) then
    raise exception 'Profile is incomplete' using errcode = 'check_violation';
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

-- ---------------------------------------------------------------------
-- Follow the founder (flag first, username @yagyok as a fallback)
-- ---------------------------------------------------------------------
create or replace function public.auto_follow_founder()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  founder uuid;
begin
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

create or replace function public.backfill_founder_follows()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_founder and (tg_op = 'INSERT' or coalesce(old.is_founder, false) = false) then
    insert into public.follows (follower_id, following_id)
    select p.id, new.id from public.profiles p where p.id <> new.id
    on conflict do nothing;
  elsif new.username = 'yagyok' and (tg_op = 'INSERT' or old.username is distinct from new.username) then
    insert into public.follows (follower_id, following_id)
    select p.id, new.id from public.profiles p where p.id <> new.id
    on conflict do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists backfill_founder_follows on public.profiles;
create trigger backfill_founder_follows
  after insert or update of username, is_founder on public.profiles
  for each row execute function public.backfill_founder_follows();

insert into public.follows (follower_id, following_id)
select p.id, f.id
from public.profiles p
join public.profiles f on f.is_founder
where p.id <> f.id
on conflict do nothing;

create or replace function public.follow_founder()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  founder uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  select id into founder
  from public.profiles
  where is_founder and id <> (select auth.uid())
  order by created_at
  limit 1;
  if founder is null then
    select id into founder
    from public.profiles
    where username = 'yagyok' and id <> (select auth.uid())
    limit 1;
  end if;
  if founder is not null then
    insert into public.follows (follower_id, following_id)
    values ((select auth.uid()), founder)
    on conflict do nothing;
  end if;
end;
$$;

revoke all on function public.follow_founder() from public, anon;
grant execute on function public.follow_founder() to authenticated;

create or replace function public.public_profiles()
returns table (
  id uuid,
  username text,
  display_name text,
  bio text,
  photos text[],
  blue_tick boolean,
  is_founder boolean,
  region text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.username, p.display_name, p.bio, p.photos, p.blue_tick, p.is_founder, p.region, p.created_at
  from public.profiles p
  where p.onboarded
    and not p.is_banned
    and (select auth.uid()) is not null;
$$;

revoke all on function public.public_profiles() from public, anon;
grant execute on function public.public_profiles() to authenticated;

-- ---------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('comment', 'like', 'reply', 'alert')),
  title text not null check (char_length(title) between 1 and 140),
  body text check (body is null or char_length(body) <= 280),
  href text check (href is null or char_length(href) <= 240),
  actor_id uuid references public.profiles (id) on delete set null,
  post_id uuid references public.posts (id) on delete cascade,
  status text not null default 'unread' check (status in ('unread', 'seen', 'opened')),
  created_at timestamptz not null default now()
);
alter table public.notifications enable row level security;
create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);
create index if not exists notifications_unread_idx
  on public.notifications (user_id, created_at desc)
  where status = 'unread';

drop policy if exists "notifications: read own" on public.notifications;
create policy "notifications: read own" on public.notifications
  for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists "notifications: update own" on public.notifications;
create policy "notifications: update own" on public.notifications
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create or replace function public.lock_notification_identity()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.user_id is distinct from old.user_id
    or new.kind is distinct from old.kind
    or new.actor_id is distinct from old.actor_id
    or new.post_id is distinct from old.post_id
  then
    raise exception 'Notification identity is fixed' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists lock_notification_identity on public.notifications;
create trigger lock_notification_identity
  before update on public.notifications
  for each row execute function public.lock_notification_identity();

create or replace function public.notify_on_founder_post()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.kind <> 'original' then
    return new;
  end if;
  if not exists (
    select 1 from public.profiles p where p.id = new.author_id and p.is_founder
  ) then
    return new;
  end if;
  insert into public.notifications (user_id, kind, title, body, href, actor_id, post_id)
  select f.follower_id,
         'alert',
         'New post from the founder',
         left(new.body, 180),
         '/post/' || new.id::text,
         new.author_id,
         new.id
  from public.follows f
  where f.following_id = new.author_id
    and f.follower_id <> new.author_id;
  return new;
end;
$$;

drop trigger if exists notify_on_founder_post on public.posts;
create trigger notify_on_founder_post
  after insert on public.posts
  for each row execute function public.notify_on_founder_post();

create or replace function public.notify_on_post_like()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_author uuid;
begin
  select author_id into v_author from public.posts where id = new.post_id;
  if v_author is null or v_author = new.user_id then
    return new;
  end if;
  insert into public.notifications (user_id, kind, title, body, href, actor_id, post_id)
  values (v_author, 'like', 'New like', 'Someone liked your post.', '/post/' || new.post_id::text, new.user_id, new.post_id);
  return new;
end;
$$;

drop trigger if exists notify_on_post_like on public.post_likes;
create trigger notify_on_post_like
  after insert on public.post_likes
  for each row execute function public.notify_on_post_like();

create or replace function public.notify_on_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_post_author uuid;
  v_parent_author uuid;
begin
  select author_id into v_post_author from public.posts where id = new.post_id;
  if new.parent_id is null then
    if v_post_author is not null and v_post_author <> new.author_id then
      insert into public.notifications (user_id, kind, title, body, href, actor_id, post_id)
      values (v_post_author, 'comment', 'New comment', left(new.body, 180), '/post/' || new.post_id::text, new.author_id, new.post_id);
    end if;
  else
    select author_id into v_parent_author from public.post_comments where id = new.parent_id;
    if v_parent_author is not null and v_parent_author <> new.author_id then
      insert into public.notifications (user_id, kind, title, body, href, actor_id, post_id)
      values (v_parent_author, 'reply', 'New reply', left(new.body, 180), '/post/' || new.post_id::text, new.author_id, new.post_id);
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists notify_on_comment on public.post_comments;
create trigger notify_on_comment
  after insert on public.post_comments
  for each row execute function public.notify_on_comment();

create or replace function public.notify_on_comment_like()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_author uuid;
  v_post uuid;
begin
  if new.reaction <> 'like' then
    return new;
  end if;
  select author_id, post_id into v_author, v_post from public.post_comments where id = new.comment_id;
  if v_author is null or v_author = new.user_id then
    return new;
  end if;
  insert into public.notifications (user_id, kind, title, body, href, actor_id, post_id)
  values (v_author, 'like', 'New like', 'Someone liked your comment.', '/post/' || v_post::text, new.user_id, v_post);
  return new;
end;
$$;

drop trigger if exists notify_on_comment_like on public.comment_reactions;
create trigger notify_on_comment_like
  after insert on public.comment_reactions
  for each row execute function public.notify_on_comment_like();

revoke all on function public.auto_follow_founder() from public, anon, authenticated;
revoke all on function public.backfill_founder_follows() from public, anon, authenticated;
revoke all on function public.notify_on_founder_post() from public, anon, authenticated;
revoke all on function public.notify_on_post_like() from public, anon, authenticated;
revoke all on function public.notify_on_comment() from public, anon, authenticated;
revoke all on function public.notify_on_comment_like() from public, anon, authenticated;
revoke all on function public.lock_notification_identity() from public, anon, authenticated;

grant select, update on public.notifications to authenticated;

-- ---------------------------------------------------------------------
-- Bookmarks and share counts
-- ---------------------------------------------------------------------
create table if not exists public.bookmarks (
  user_id uuid not null references public.profiles (id) on delete cascade,
  post_id uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
alter table public.bookmarks enable row level security;
create index if not exists bookmarks_user_idx on public.bookmarks (user_id, created_at desc);
drop policy if exists "bookmarks: read own" on public.bookmarks;
create policy "bookmarks: read own" on public.bookmarks
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "bookmarks: save own" on public.bookmarks;
create policy "bookmarks: save own" on public.bookmarks
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "bookmarks: remove own" on public.bookmarks;
create policy "bookmarks: remove own" on public.bookmarks
  for delete to authenticated using (user_id = (select auth.uid()));

create table if not exists public.post_shares (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  mode text not null check (mode in ('text', 'image')),
  created_at timestamptz not null default now()
);
alter table public.post_shares enable row level security;
create index if not exists post_shares_post_idx on public.post_shares (post_id);
drop policy if exists "shares: read" on public.post_shares;
create policy "shares: read" on public.post_shares for select to authenticated using (true);
drop policy if exists "shares: write own" on public.post_shares;
create policy "shares: write own" on public.post_shares
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists "posts: delete own" on public.posts;
create policy "posts: delete own" on public.posts
  for delete to authenticated
  using (
    author_id = (select auth.uid())
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and (p.is_founder or p.role in ('admin', 'founder'))
    )
  );

grant select, insert, delete on public.bookmarks to authenticated;
grant select, insert on public.post_shares to authenticated;
grant delete on public.posts to authenticated;

-- ---------------------------------------------------------------------
-- Founder-authored ads
-- ---------------------------------------------------------------------
alter table public.advertisers add column if not exists owner_id uuid references public.profiles (id) on delete set null;
alter table public.ad_campaigns add column if not exists cta_url text;
alter table public.ad_campaigns drop constraint if exists ad_campaigns_cta_url_check;
alter table public.ad_campaigns add constraint ad_campaigns_cta_url_check
  check (cta_url is null or char_length(cta_url) <= 300);

drop policy if exists "advertisers: founder inserts" on public.advertisers;
create policy "advertisers: founder inserts" on public.advertisers
  for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.is_founder
    )
  );
drop policy if exists "campaigns: founder inserts" on public.ad_campaigns;
create policy "campaigns: founder inserts" on public.ad_campaigns
  for insert to authenticated
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.is_founder
    )
    and exists (
      select 1 from public.advertisers a
      where a.id = advertiser_id and a.owner_id = (select auth.uid())
    )
  );
drop policy if exists "campaigns: founder updates" on public.ad_campaigns;
create policy "campaigns: founder updates" on public.ad_campaigns
  for update to authenticated
  using (
    exists (
      select 1
      from public.advertisers a
      join public.profiles p on p.id = (select auth.uid())
      where a.id = advertiser_id and a.owner_id = p.id and p.is_founder
    )
  )
  with check (
    exists (
      select 1
      from public.advertisers a
      join public.profiles p on p.id = (select auth.uid())
      where a.id = advertiser_id and a.owner_id = p.id and p.is_founder
    )
  );

grant insert on public.advertisers to authenticated;
grant insert, update on public.ad_campaigns to authenticated;

-- ---------------------------------------------------------------------
-- Marketplace. Listing requires a blue tick; browsing is open.
-- ---------------------------------------------------------------------
create table if not exists public.marketplace_listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  brand text not null check (char_length(brand) between 1 and 80),
  description text not null check (char_length(description) between 1 and 500),
  price_ngn numeric check (price_ngn is null or price_ngn >= 0),
  photos text[] not null check (cardinality(photos) between 3 and 5),
  status text not null default 'active' check (status in ('active', 'sold', 'removed')),
  created_at timestamptz not null default now()
);
alter table public.marketplace_listings enable row level security;
create index if not exists marketplace_listings_seller_idx
  on public.marketplace_listings (seller_id, created_at desc);
create index if not exists marketplace_listings_active_idx
  on public.marketplace_listings (created_at desc)
  where status = 'active';

create or replace function public.enforce_listing_rules()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  photo text;
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = new.seller_id and p.blue_tick and p.kyc_status = 'approved'
  ) then
    raise exception 'Only verified members can list items' using errcode = 'check_violation';
  end if;
  if cardinality(new.photos) < 3 or cardinality(new.photos) > 5 then
    raise exception 'Add 3 to 5 photos' using errcode = 'check_violation';
  end if;
  foreach photo in array new.photos loop
    if photo not like new.seller_id::text || '/%' then
      raise exception 'Invalid listing photo' using errcode = 'check_violation';
    end if;
  end loop;
  return new;
end;
$$;

drop trigger if exists enforce_listing_rules on public.marketplace_listings;
create trigger enforce_listing_rules
  before insert or update on public.marketplace_listings
  for each row execute function public.enforce_listing_rules();

drop policy if exists "listings: read active or own" on public.marketplace_listings;
create policy "listings: read active or own" on public.marketplace_listings
  for select to authenticated
  using (status = 'active' or seller_id = (select auth.uid()));
drop policy if exists "listings: verified insert" on public.marketplace_listings;
create policy "listings: verified insert" on public.marketplace_listings
  for insert to authenticated
  with check (
    seller_id = (select auth.uid())
    and status = 'active'
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.blue_tick and p.kyc_status = 'approved'
    )
  );
drop policy if exists "listings: update own" on public.marketplace_listings;
create policy "listings: update own" on public.marketplace_listings
  for update to authenticated
  using (seller_id = (select auth.uid()))
  with check (seller_id = (select auth.uid()));

grant select, insert, update on public.marketplace_listings to authenticated;
revoke all on function public.enforce_listing_rules() from public, anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('marketplace', 'marketplace', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "marketplace: upload own" on storage.objects;
create policy "marketplace: upload own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'marketplace' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "marketplace: update own" on storage.objects;
create policy "marketplace: update own" on storage.objects
  for update to authenticated
  using (bucket_id = 'marketplace' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'marketplace' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "marketplace: delete own" on storage.objects;
create policy "marketplace: delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'marketplace' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------------
-- Fundraiser zone. Pending requests stay hidden until an admin approves.
-- ---------------------------------------------------------------------
create table if not exists public.platform_finance (
  id int primary key default 1 check (id = 1),
  bank_name text not null default 'Luckey Finance',
  account_name text not null default 'Luckey Sponsorship',
  account_number text not null default '0000000000',
  instructions text
);
alter table public.platform_finance enable row level security;
insert into public.platform_finance (id, bank_name, account_name, account_number, instructions)
values (
  1,
  'Luckey Finance',
  'Luckey Sponsorship',
  '0000000000',
  'Put the campaign reference in the transfer description so finance can match your payment.'
)
on conflict (id) do nothing;

drop policy if exists "finance: read" on public.platform_finance;
create policy "finance: read" on public.platform_finance
  for select to authenticated using (true);
drop policy if exists "finance: founder updates" on public.platform_finance;
create policy "finance: founder updates" on public.platform_finance
  for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_founder))
  with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_founder));
grant select, update on public.platform_finance to authenticated;

create table if not exists public.fundraisers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 3 and 120),
  plan text not null check (char_length(plan) between 20 and 4000),
  target_ngn numeric not null check (target_ngn > 0),
  funded_ngn numeric not null default 0 check (funded_ngn >= 0),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'completed')),
  reference_code text not null unique default ('LK-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))),
  created_at timestamptz not null default now()
);
alter table public.fundraisers enable row level security;
create index if not exists fundraisers_status_idx on public.fundraisers (status, created_at desc);
create index if not exists fundraisers_owner_idx on public.fundraisers (owner_id, created_at desc);

create table if not exists public.fundraiser_needs (
  id uuid primary key default gen_random_uuid(),
  fundraiser_id uuid not null references public.fundraisers (id) on delete cascade,
  label text not null check (char_length(label) between 2 and 160),
  quantity int not null default 1 check (quantity > 0),
  estimated_ngn numeric check (estimated_ngn is null or estimated_ngn >= 0),
  sort_order int not null default 0
);
alter table public.fundraiser_needs enable row level security;
create index if not exists fundraiser_needs_parent_idx on public.fundraiser_needs (fundraiser_id, sort_order);

create table if not exists public.fundraiser_contributions (
  id uuid primary key default gen_random_uuid(),
  fundraiser_id uuid not null references public.fundraisers (id) on delete cascade,
  contributor_id uuid not null references public.profiles (id) on delete cascade,
  amount_ngn numeric not null check (amount_ngn > 0),
  receipt_path text,
  message text check (message is null or char_length(message) <= 1000),
  status text not null default 'pending' check (status in ('pending', 'verified', 'rejected')),
  created_at timestamptz not null default now()
);
alter table public.fundraiser_contributions enable row level security;
create index if not exists fundraiser_contributions_parent_idx
  on public.fundraiser_contributions (fundraiser_id, created_at desc);
create index if not exists fundraiser_contributions_user_idx
  on public.fundraiser_contributions (contributor_id, created_at desc);

drop policy if exists "fundraisers: read visible" on public.fundraisers;
create policy "fundraisers: read visible" on public.fundraisers
  for select to authenticated
  using (
    status = 'approved'
    or status = 'completed'
    or owner_id = (select auth.uid())
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and (p.is_founder or p.role in ('admin', 'founder'))
    )
  );
drop policy if exists "fundraisers: submit own" on public.fundraisers;
create policy "fundraisers: submit own" on public.fundraisers
  for insert to authenticated
  with check (owner_id = (select auth.uid()) and status = 'pending');

drop policy if exists "needs: read with parent" on public.fundraiser_needs;
create policy "needs: read with parent" on public.fundraiser_needs
  for select to authenticated
  using (
    exists (
      select 1 from public.fundraisers f
      where f.id = fundraiser_id
        and (
          f.status in ('approved', 'completed')
          or f.owner_id = (select auth.uid())
          or exists (
            select 1 from public.profiles p
            where p.id = (select auth.uid()) and (p.is_founder or p.role in ('admin', 'founder'))
          )
        )
    )
  );
drop policy if exists "needs: insert own" on public.fundraiser_needs;
create policy "needs: insert own" on public.fundraiser_needs
  for insert to authenticated
  with check (
    exists (
      select 1 from public.fundraisers f
      where f.id = fundraiser_id and f.owner_id = (select auth.uid()) and f.status = 'pending'
    )
  );

drop policy if exists "contributions: read own or staff" on public.fundraiser_contributions;
create policy "contributions: read own or staff" on public.fundraiser_contributions
  for select to authenticated
  using (
    contributor_id = (select auth.uid())
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and (p.is_founder or p.role in ('admin', 'founder'))
    )
  );
drop policy if exists "contributions: submit own" on public.fundraiser_contributions;
create policy "contributions: submit own" on public.fundraiser_contributions
  for insert to authenticated
  with check (
    contributor_id = (select auth.uid())
    and status = 'pending'
    and exists (
      select 1 from public.fundraisers f
      where f.id = fundraiser_id and f.status = 'approved'
    )
  );

grant select, insert on public.fundraisers to authenticated;
grant select, insert on public.fundraiser_needs to authenticated;
grant select, insert on public.fundraiser_contributions to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 8388608, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "receipts: upload own" on storage.objects;
create policy "receipts: upload own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "receipts: read own" on storage.objects;
create policy "receipts: read own" on storage.objects
  for select to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------------
-- Remove seeded demo accounts, their posts, and demo advertisers.
-- The founder account @yagyok is kept.
-- ---------------------------------------------------------------------
delete from public.ad_campaigns
where body in (
  'Breakfast that keeps up with a long lecture day. A tin in the hostel kitchen still counts as a plan.',
  'Move money without the speech. Cowry is a demo advertiser — your transfer to Luckey still goes to the founder account.',
  'Short courses for people who already have a job. Evenings only, no video on this feed.'
);

delete from public.advertisers
where username in ('peakmilk', 'cowrybank', 'naijalearn');

delete from public.groups
where slug = 'campus-builders'
  and about = 'A public group for people shipping small products. Blocks do not hide posts here.';

do $$
begin
  delete from auth.users
  where lower(email) in (
    'adaeze.okafor@gmail.com',
    'tunde.balogun@gmail.com',
    'chika.n@gmail.com',
    'kwame.mensah@gmail.com',
    'lena.okoye@gmail.com',
    'nora.bello@gmail.com',
    'zara.secret@gmail.com'
  );
exception
  when insufficient_privilege or undefined_table then
    raise notice 'Skipped auth.users demo cleanup: %', sqlerrm;
end $$;

delete from public.profiles
where lower(email) in (
  'adaeze.okafor@gmail.com',
  'tunde.balogun@gmail.com',
  'chika.n@gmail.com',
  'kwame.mensah@gmail.com',
  'lena.okoye@gmail.com',
  'nora.bello@gmail.com',
  'zara.secret@gmail.com'
);
