-- Student Finance - Supabase PostgreSQL Schema & Row Level Security (RLS)
-- Run this in your Supabase SQL Editor if your tables are not yet created or need RLS policies.

-- 1. profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Student',
  currency text not null default 'INR' check (currency in ('INR', 'USD', 'EUR')),
  monthly_budget numeric(12, 2) not null default 0 check (monthly_budget >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. transactions
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  amount numeric(12, 2) not null check (amount > 0),
  type text not null check (type in ('income', 'expense')),
  category text not null check (category in ('Food','Transport','Education','Shopping','Entertainment','Bills','Health','Other')),
  date date not null,
  description text not null default '',
  created_at timestamptz not null default now()
);

-- 3. category_budgets
create table if not exists public.category_budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  category text not null check (category in ('Food','Transport','Education','Shopping','Entertainment','Bills','Health','Other')),
  monthly_limit numeric(12, 2) not null check (monthly_limit > 0),
  created_at timestamptz not null default now(),
  unique (user_id, category)
);

-- 4. savings_goals
create table if not exists public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  target_amount numeric(12, 2) not null check (target_amount > 0),
  saved_amount numeric(12, 2) not null default 0 check (saved_amount >= 0),
  target_date date,
  created_at timestamptz not null default now()
);

-- Enable Row Level Security (RLS) on all user-owned tables
alter table public.profiles enable row level security;
alter table public.transactions enable row level security;
alter table public.category_budgets enable row level security;
alter table public.savings_goals enable row level security;

-- Profiles policies
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile" on public.profiles
  for insert with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- Transactions policies
drop policy if exists "Users can view own transactions" on public.transactions;
create policy "Users can view own transactions" on public.transactions
  for select using (auth.uid() = user_id);

drop policy if exists "Users can insert own transactions" on public.transactions;
create policy "Users can insert own transactions" on public.transactions
  for insert with check (auth.uid() = user_id);

drop policy if exists "Users can update own transactions" on public.transactions;
create policy "Users can update own transactions" on public.transactions
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users can delete own transactions" on public.transactions;
create policy "Users can delete own transactions" on public.transactions
  for delete using (auth.uid() = user_id);

-- Category budgets policies
drop policy if exists "Users can view own category budgets" on public.category_budgets;
create policy "Users can view own category budgets" on public.category_budgets
  for select using (auth.uid() = user_id);

drop policy if exists "Users can insert own category budgets" on public.category_budgets;
create policy "Users can insert own category budgets" on public.category_budgets
  for insert with check (auth.uid() = user_id);

drop policy if exists "Users can update own category budgets" on public.category_budgets;
create policy "Users can update own category budgets" on public.category_budgets
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users can delete own category budgets" on public.category_budgets;
create policy "Users can delete own category budgets" on public.category_budgets
  for delete using (auth.uid() = user_id);

-- Savings goals policies
drop policy if exists "Users can view own savings goals" on public.savings_goals;
create policy "Users can view own savings goals" on public.savings_goals
  for select using (auth.uid() = user_id);

drop policy if exists "Users can insert own savings goals" on public.savings_goals;
create policy "Users can insert own savings goals" on public.savings_goals
  for insert with check (auth.uid() = user_id);

drop policy if exists "Users can update own savings goals" on public.savings_goals;
create policy "Users can update own savings goals" on public.savings_goals
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users can delete own savings goals" on public.savings_goals;
create policy "Users can delete own savings goals" on public.savings_goals
  for delete using (auth.uid() = user_id);
