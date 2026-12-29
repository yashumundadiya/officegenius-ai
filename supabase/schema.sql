-- ============================================================
-- OFFICEGENIUS AI — PostgreSQL / Supabase Production Schema
-- Run this in Supabase SQL Editor or via psql for cloud deploys
-- ============================================================

create extension if not exists "pgcrypto";

-- 1. Users profile table (extends auth.users when using Supabase Auth)
create table if not exists public.users (
  user_id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique,
  password_hash text,
  role text not null default 'user' check (role in ('user', 'admin')),
  avatar_url text,
  preferred_language text not null default 'en' check (preferred_language in ('en', 'hi')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Expandable Office Knowledge Database (Excel, Word, PowerPoint)
create table if not exists public.office_content (
  content_id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  application_type text not null check (application_type in ('excel', 'word', 'powerpoint')),
  category text not null,
  title text not null,
  description text not null,
  syntax text,
  example text,
  example_result text,
  explanation text not null,
  what_is_it text,
  why_used text,
  where_to_find text,
  how_to_use text,
  steps jsonb not null default '[]'::jsonb,
  common_mistakes jsonb not null default '[]'::jsonb,
  shortcuts jsonb not null default '[]'::jsonb,
  related_items jsonb not null default '[]'::jsonb,
  keywords jsonb not null default '[]'::jsonb,
  difficulty text not null check (difficulty in ('beginner', 'intermediate', 'advanced')),
  supported_versions text not null default 'Microsoft 365, Office 2021, Office 2019',
  is_popular boolean not null default false,
  is_recent boolean not null default false,
  source_url text,
  last_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_office_content_app on public.office_content (application_type);
create index if not exists idx_office_content_cat on public.office_content (category);
create index if not exists idx_office_content_diff on public.office_content (difficulty);
create index if not exists idx_office_content_recent on public.office_content (is_recent) where is_recent = true;
create index if not exists idx_office_content_fts on public.office_content
  using gin (to_tsvector('english', coalesce(title,'') || ' ' || coalesce(description,'') || ' ' || coalesce(explanation,'')));

-- 3. Structured Tutorials (Beginner / Intermediate / Advanced)
create table if not exists public.tutorials (
  tutorial_id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  application_type text not null check (application_type in ('excel', 'word', 'powerpoint')),
  category text not null,
  summary text not null,
  steps jsonb not null default '[]'::jsonb,
  example text,
  sample_data text,
  estimated_minutes integer not null default 10,
  difficulty text not null check (difficulty in ('beginner', 'intermediate', 'advanced')),
  is_recent boolean not null default false,
  source_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. FAQs
create table if not exists public.faqs (
  faq_id uuid primary key default gen_random_uuid(),
  application_type text not null check (application_type in ('excel', 'word', 'powerpoint')),
  question text not null,
  answer text not null,
  created_at timestamptz not null default now()
);

-- 5. User AI Questions & Photo Solver Analyses
create table if not exists public.user_questions (
  question_id uuid primary key default gen_random_uuid(),
  owner_id text not null,
  user_id uuid references public.users(user_id) on delete set null,
  mode text not null check (mode in ('tutor', 'photo_solver')),
  application_type text default 'general' check (application_type in ('excel', 'word', 'powerpoint', 'general')),
  question text not null,
  image_url text,
  ai_response text not null,
  structured_response jsonb,
  interaction_id text,
  language text not null default 'en',
  is_saved boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_user_questions_owner on public.user_questions (owner_id, created_at desc);

-- 6. Bookmarks
create table if not exists public.bookmarks (
  bookmark_id uuid primary key default gen_random_uuid(),
  owner_id text not null,
  user_id uuid references public.users(user_id) on delete set null,
  item_type text not null check (item_type in ('content', 'tutorial', 'question')),
  item_id text not null,
  created_at timestamptz not null default now(),
  unique (owner_id, item_type, item_id)
);

-- 7. Personal Collections
create table if not exists public.collections (
  collection_id uuid primary key default gen_random_uuid(),
  owner_id text not null,
  user_id uuid references public.users(user_id) on delete set null,
  name text not null,
  description text,
  color text not null default '#6366f1',
  created_at timestamptz not null default now()
);

create table if not exists public.collection_items (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references public.collections(collection_id) on delete cascade,
  item_type text not null check (item_type in ('content', 'tutorial', 'question')),
  item_id text not null,
  added_at timestamptz not null default now(),
  unique (collection_id, item_type, item_id)
);

-- 8. Search History & Recently Viewed
create table if not exists public.search_history (
  search_id uuid primary key default gen_random_uuid(),
  owner_id text not null,
  search_query text not null,
  application_filter text,
  result_count integer not null default 0,
  timestamp timestamptz not null default now()
);

create table if not exists public.recently_viewed (
  view_id uuid primary key default gen_random_uuid(),
  owner_id text not null,
  item_type text not null check (item_type in ('content', 'tutorial')),
  item_id text not null,
  viewed_at timestamptz not null default now(),
  unique (owner_id, item_type, item_id)
);

-- 9. Automatic Content Updates Queue
create table if not exists public.pending_updates (
  update_id uuid primary key default gen_random_uuid(),
  application_type text not null check (application_type in ('excel', 'word', 'powerpoint')),
  category text not null,
  title text not null,
  description text not null,
  syntax text,
  example text,
  explanation text,
  difficulty text not null default 'intermediate' check (difficulty in ('beginner', 'intermediate', 'advanced')),
  supported_versions text not null default 'Microsoft 365',
  source_url text not null,
  source_name text not null,
  change_type text not null default 'new' check (change_type in ('new', 'modified')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  detected_at timestamptz not null default now(),
  verified_at timestamptz,
  unique (application_type, title)
);

-- 10. Practice Quizzes & Attempts
create table if not exists public.quiz_questions (
  quiz_id uuid primary key default gen_random_uuid(),
  application_type text not null check (application_type in ('excel', 'word', 'powerpoint')),
  difficulty text not null check (difficulty in ('beginner', 'intermediate', 'advanced')),
  question_type text not null check (question_type in ('mcq', 'formula')),
  prompt text not null,
  context_data text,
  options jsonb default '[]'::jsonb,
  correct_answer text not null,
  accepted_answers jsonb default '[]'::jsonb,
  explanation text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.quiz_attempts (
  attempt_id uuid primary key default gen_random_uuid(),
  owner_id text not null,
  quiz_id uuid not null references public.quiz_questions(quiz_id) on delete cascade,
  submitted_answer text not null,
  is_correct boolean not null,
  attempted_at timestamptz not null default now()
);

-- ============================================================
-- Row Level Security (Supabase Production Policies)
-- ============================================================
alter table public.office_content enable row level security;
alter table public.tutorials enable row level security;
alter table public.faqs enable row level security;
alter table public.bookmarks enable row level security;
alter table public.collections enable row level security;
alter table public.user_questions enable row level security;

-- Public read access for learning content (Guest-friendly)
create policy "Public read office_content" on public.office_content for select using (true);
create policy "Public read tutorials" on public.tutorials for select using (true);
create policy "Public read faqs" on public.faqs for select using (true);

-- Authenticated users manage their own bookmarks / collections / AI history
create policy "Users manage own bookmarks" on public.bookmarks
  for all using (auth.uid() = user_id);
create policy "Users manage own collections" on public.collections
  for all using (auth.uid() = user_id);
create policy "Users manage own questions" on public.user_questions
  for all using (auth.uid() = user_id);

-- Supabase Storage bucket for uploaded screenshots:
-- insert into storage.buckets (id, name, public) values ('officegenius-uploads', 'officegenius-uploads', false);
