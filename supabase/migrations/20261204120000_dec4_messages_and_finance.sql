-- Dec 4 2026. Direct messages for blue-tick members, and the founder's payout account.
-- Idempotent. Does not insert posts, comments, or sample threads.

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_low uuid not null references public.profiles (id) on delete cascade,
  user_high uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_low, user_high),
  check (user_low < user_high)
);

create table if not exists public.conversation_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists conversation_messages_thread_idx
  on public.conversation_messages (conversation_id, created_at);

alter table public.conversations enable row level security;
alter table public.conversation_messages enable row level security;

create or replace function public.profile_has_blue_tick(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select p.blue_tick from public.profiles p where p.id = uid), false);
$$;

revoke all on function public.profile_has_blue_tick(uuid) from public, anon;
grant execute on function public.profile_has_blue_tick(uuid) to authenticated;

drop policy if exists "conversations: read own" on public.conversations;
create policy "conversations: read own" on public.conversations
  for select to authenticated
  using ((select auth.uid()) in (user_low, user_high));

drop policy if exists "conversations: blue tick starts" on public.conversations;
create policy "conversations: blue tick starts" on public.conversations
  for insert to authenticated
  with check (
    (select auth.uid()) in (user_low, user_high)
    and public.profile_has_blue_tick((select auth.uid()))
    and not public.is_blocked_between(user_low, user_high)
  );

drop policy if exists "conversation messages: read own" on public.conversation_messages;
create policy "conversation messages: read own" on public.conversation_messages
  for select to authenticated
  using (
    exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and (select auth.uid()) in (c.user_low, c.user_high)
    )
  );

drop policy if exists "conversation messages: blue tick sends" on public.conversation_messages;
create policy "conversation messages: blue tick sends" on public.conversation_messages
  for insert to authenticated
  with check (
    sender = (select auth.uid())
    and public.profile_has_blue_tick(sender)
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and sender in (c.user_low, c.user_high)
        and not public.is_blocked_between(c.user_low, c.user_high)
    )
  );

grant select, insert on public.conversations to authenticated;
grant select, insert on public.conversation_messages to authenticated;

insert into public.platform_finance (id, bank_name, account_name, account_number, instructions)
values (
  1,
  'GTBank',
  'Yagyok Faddah',
  '0655406168',
  'Use your username and the plan as the transfer description.'
)
on conflict (id) do update
set bank_name = excluded.bank_name,
    account_name = excluded.account_name,
    account_number = excluded.account_number,
    instructions = excluded.instructions
where public.platform_finance.account_number = '0000000000'
   or public.platform_finance.bank_name = 'Luckey Finance'
   or public.platform_finance.account_name = 'Luckey Sponsorship';
