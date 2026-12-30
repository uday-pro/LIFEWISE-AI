-- ============================================================================
-- LIFEWISE AI — Complete Supabase PostgreSQL Schema & Security Setup
-- Run this script inside Supabase Dashboard -> SQL Editor -> New Query
-- Includes all 10 tables, relationships, indexes, updated_at triggers,
-- strict Row Level Security (RLS), and Storage bucket policies.
-- ============================================================================

create extension if not exists pgcrypto;

-- Helper trigger function for maintaining updated_at timestamps (SECURITY INVOKER)
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- 1. PROFILES
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  preferred_language text not null default 'en' check (preferred_language in ('en', 'te', 'hi')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

create policy "profiles_insert_own" on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = id);

create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

-- Auto-create profile row on new user signup (SECURITY DEFINER in non-exposed trigger pattern)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Restrict direct execution of trigger function from public roles
revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- 2. USER PREFERENCES
-- ============================================================================
create table if not exists public.user_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  language text not null default 'en' check (language in ('en', 'te', 'hi')),
  high_contrast boolean not null default false,
  large_text boolean not null default false,
  reduced_motion boolean not null default false,
  last_hub text not null default 'scan' check (last_hub in ('scan', 'home', 'today', 'plan')),
  intro_completed boolean not null default false,
  hydration_goal_ml integer not null default 2000 check (hydration_goal_ml between 500 and 8000),
  currency text not null default 'INR',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_preferences enable row level security;

create policy "user_preferences_select_own" on public.user_preferences
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "user_preferences_insert_own" on public.user_preferences
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "user_preferences_update_own" on public.user_preferences
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "user_preferences_delete_own" on public.user_preferences
  for delete to authenticated using ((select auth.uid()) = user_id);

create trigger trg_user_preferences_updated_at
  before update on public.user_preferences
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 3. CHAT HISTORY
-- ============================================================================
create table if not exists public.chat_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id text not null default 'global',
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null,
  hub_context text,
  routed_tool text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_chat_history_user_created on public.chat_history (user_id, created_at desc);

alter table public.chat_history enable row level security;

create policy "chat_history_select_own" on public.chat_history
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "chat_history_insert_own" on public.chat_history
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "chat_history_delete_own" on public.chat_history
  for delete to authenticated using ((select auth.uid()) = user_id);

-- ============================================================================
-- 4. SAVED DOCUMENTS
-- ============================================================================
create table if not exists public.saved_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  file_name text,
  file_type text,
  file_size bigint,
  storage_path text,
  summary text,
  extracted_text text,
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_saved_documents_user_created on public.saved_documents (user_id, created_at desc);

alter table public.saved_documents enable row level security;

create policy "saved_documents_select_own" on public.saved_documents
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "saved_documents_insert_own" on public.saved_documents
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "saved_documents_update_own" on public.saved_documents
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "saved_documents_delete_own" on public.saved_documents
  for delete to authenticated using ((select auth.uid()) = user_id);

create trigger trg_saved_documents_updated_at
  before update on public.saved_documents
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 5. SAVED RECIPES
-- ============================================================================
create table if not exists public.saved_recipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text,
  prep_minutes integer,
  dietary_tags text[] not null default '{}',
  ingredients jsonb not null default '[]'::jsonb,
  instructions jsonb not null default '[]'::jsonb,
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_saved_recipes_user_created on public.saved_recipes (user_id, created_at desc);

alter table public.saved_recipes enable row level security;

create policy "saved_recipes_select_own" on public.saved_recipes
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "saved_recipes_insert_own" on public.saved_recipes
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "saved_recipes_update_own" on public.saved_recipes
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "saved_recipes_delete_own" on public.saved_recipes
  for delete to authenticated using ((select auth.uid()) = user_id);

create trigger trg_saved_recipes_updated_at
  before update on public.saved_recipes
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 6. PLANNER TASKS
-- ============================================================================
create table if not exists public.planner_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  notes text,
  due_date date not null default current_date,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  category text not null default 'Personal',
  completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_planner_tasks_user_due on public.planner_tasks (user_id, due_date asc);

alter table public.planner_tasks enable row level security;

create policy "planner_tasks_select_own" on public.planner_tasks
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "planner_tasks_insert_own" on public.planner_tasks
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "planner_tasks_update_own" on public.planner_tasks
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "planner_tasks_delete_own" on public.planner_tasks
  for delete to authenticated using ((select auth.uid()) = user_id);

create trigger trg_planner_tasks_updated_at
  before update on public.planner_tasks
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 7. EXPENSE RECORDS
-- ============================================================================
create table if not exists public.expense_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  amount numeric(12, 2) not null check (amount >= 0),
  record_type text not null default 'expense' check (record_type in ('income', 'expense')),
  category text not null default 'Other',
  record_date date not null default current_date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_expense_records_user_date on public.expense_records (user_id, record_date desc);

alter table public.expense_records enable row level security;

create policy "expense_records_select_own" on public.expense_records
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "expense_records_insert_own" on public.expense_records
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "expense_records_update_own" on public.expense_records
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "expense_records_delete_own" on public.expense_records
  for delete to authenticated using ((select auth.uid()) = user_id);

create trigger trg_expense_records_updated_at
  before update on public.expense_records
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 8. SAVINGS GOALS
-- ============================================================================
create table if not exists public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  target_amount numeric(12, 2) not null check (target_amount > 0),
  saved_amount numeric(12, 2) not null default 0 check (saved_amount >= 0),
  target_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_savings_goals_user_created on public.savings_goals (user_id, created_at desc);

alter table public.savings_goals enable row level security;

create policy "savings_goals_select_own" on public.savings_goals
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "savings_goals_insert_own" on public.savings_goals
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "savings_goals_update_own" on public.savings_goals
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "savings_goals_delete_own" on public.savings_goals
  for delete to authenticated using ((select auth.uid()) = user_id);

create trigger trg_savings_goals_updated_at
  before update on public.savings_goals
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 9. PLANT RECORDS
-- ============================================================================
create table if not exists public.plant_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  species text,
  water_interval_days integer not null default 3 check (water_interval_days between 1 and 90),
  last_watered_at timestamptz not null default now(),
  sunlight text,
  care_notes text,
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_plant_records_user_created on public.plant_records (user_id, created_at desc);

alter table public.plant_records enable row level security;

create policy "plant_records_select_own" on public.plant_records
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "plant_records_insert_own" on public.plant_records
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "plant_records_update_own" on public.plant_records
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "plant_records_delete_own" on public.plant_records
  for delete to authenticated using ((select auth.uid()) = user_id);

create trigger trg_plant_records_updated_at
  before update on public.plant_records
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 10. SAVED CONTENT (Travel plans, scam checks, notes, daily facts, scans)
-- ============================================================================
create table if not exists public.saved_content (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  content_type text not null check (content_type in ('document', 'recipe', 'travel', 'scam-check', 'note', 'scan', 'learning')),
  title text not null,
  summary text,
  body text,
  metadata jsonb not null default '{}'::jsonb,
  storage_path text,
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_saved_content_user_type on public.saved_content (user_id, content_type, created_at desc);

alter table public.saved_content enable row level security;

create policy "saved_content_select_own" on public.saved_content
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "saved_content_insert_own" on public.saved_content
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "saved_content_update_own" on public.saved_content
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "saved_content_delete_own" on public.saved_content
  for delete to authenticated using ((select auth.uid()) = user_id);

create trigger trg_saved_content_updated_at
  before update on public.saved_content
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- EXPLICIT DATA API GRANTS (for Supabase projects without auto-expose)
-- ============================================================================
grant usage on schema public to authenticated;
grant select, insert, update, delete on
  public.profiles,
  public.user_preferences,
  public.chat_history,
  public.saved_documents,
  public.saved_recipes,
  public.planner_tasks,
  public.expense_records,
  public.savings_goals,
  public.plant_records,
  public.saved_content
to authenticated;

-- ============================================================================
-- STORAGE BUCKET & POLICIES (Private bucket: user-files)
-- Upsert requires INSERT + SELECT + UPDATE policies
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'user-files',
  'user-files',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'text/plain', 'text/markdown']
)
on conflict (id) do nothing;

create policy "user_files_select_own" on storage.objects
  for select to authenticated
  using (bucket_id = 'user-files' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "user_files_insert_own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'user-files' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "user_files_update_own" on storage.objects
  for update to authenticated
  using (bucket_id = 'user-files' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'user-files' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "user_files_delete_own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'user-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
