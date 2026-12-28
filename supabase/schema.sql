create table if not exists public.user_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  hsk_level smallint not null check (hsk_level between 1 and 9),
  lesson_topic text not null,
  score integer not null check (score between 0 and 100),
  xp integer not null check (xp >= 0),
  completed_at timestamptz not null default now()
);

create index if not exists user_progress_user_completed_idx
  on public.user_progress (user_id, completed_at desc);

alter table public.user_progress enable row level security;

drop policy if exists "Users can read their own progress" on public.user_progress;
create policy "Users can read their own progress"
  on public.user_progress
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert their own progress" on public.user_progress;
create policy "Users can insert their own progress"
  on public.user_progress
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);
