-- Step 1: Comprehensive Read-Only Live Schema, Trigger, Privilege, and RLS Inspection
-- Run this in the Supabase SQL Editor BEFORE running 002_username_auth_migration.sql.
-- Strictly read-only: does NOT modify any table, policy, trigger, function, or record,
-- and does NOT expose any user emails, passwords, tokens, or secrets.

-- 1. Exact columns, types, defaults, and nullability of all 4 finance tables
SELECT
  table_name,
  ordinal_position,
  column_name,
  data_type,
  udt_name,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('profiles', 'transactions', 'category_budgets', 'savings_goals')
ORDER BY table_name, ordinal_position;

-- 2. Primary keys, foreign keys, referenced tables, and ON DELETE rules
SELECT
  tc.table_name,
  tc.constraint_name,
  tc.constraint_type,
  kcu.column_name,
  ccu.table_schema AS referenced_schema,
  ccu.table_name AS referenced_table,
  ccu.column_name AS referenced_column,
  rc.update_rule,
  rc.delete_rule
FROM information_schema.table_constraints tc
LEFT JOIN information_schema.key_column_usage kcu
  ON tc.constraint_name = kcu.constraint_name
  AND tc.table_schema = kcu.table_schema
LEFT JOIN information_schema.constraint_column_usage ccu
  ON tc.constraint_name = ccu.constraint_name
  AND tc.constraint_schema = ccu.constraint_schema
LEFT JOIN information_schema.referential_constraints rc
  ON tc.constraint_name = rc.constraint_name
  AND tc.constraint_schema = rc.constraint_schema
WHERE tc.table_schema = 'public'
  AND tc.table_name IN ('profiles', 'transactions', 'category_budgets', 'savings_goals')
ORDER BY tc.table_name, tc.constraint_type, tc.constraint_name, kcu.ordinal_position;

-- 3. RLS enabled status and all RLS policies (USING and WITH CHECK)
SELECT
  c.relname AS table_name,
  c.relrowsecurity AS rls_enabled,
  c.relforcerowsecurity AS rls_forced
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname IN ('profiles', 'transactions', 'category_budgets', 'savings_goals')
ORDER BY c.relname;

SELECT
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual AS using_expression,
  with_check AS with_check_expression
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('profiles', 'transactions', 'category_budgets', 'savings_goals')
ORDER BY tablename, policyname;

-- 4. Table-level and column-level privileges for anon, authenticated, and service_role
SELECT
  table_name,
  grantee,
  privilege_type,
  is_grantable
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND table_name IN ('profiles', 'transactions', 'category_budgets', 'savings_goals')
  AND grantee IN ('anon', 'authenticated', 'service_role', 'PUBLIC')
ORDER BY table_name, grantee, privilege_type;

SELECT
  table_name,
  column_name,
  grantee,
  privilege_type
FROM information_schema.column_privileges
WHERE table_schema = 'public'
  AND table_name IN ('profiles', 'transactions', 'category_budgets', 'savings_goals')
  AND grantee IN ('anon', 'authenticated', 'service_role', 'PUBLIC')
ORDER BY table_name, column_name, grantee, privilege_type;

-- 5 & 9. Existing triggers on auth.users and public.profiles (detects auto-profile signup triggers)
SELECT
  ns.nspname AS table_schema,
  cls.relname AS table_name,
  trg.tgname AS trigger_name,
  trg.tgenabled AS enabled_state,
  pg_get_triggerdef(trg.oid) AS trigger_definition,
  fn_ns.nspname AS function_schema,
  fn.proname AS function_name
FROM pg_trigger trg
JOIN pg_class cls ON cls.oid = trg.tgrelid
JOIN pg_namespace ns ON ns.oid = cls.relnamespace
JOIN pg_proc fn ON fn.oid = trg.tgfoid
JOIN pg_namespace fn_ns ON fn_ns.oid = fn.pronamespace
WHERE NOT trg.tgisinternal
  AND (
    (ns.nspname = 'auth' AND cls.relname = 'users')
    OR (ns.nspname = 'public' AND cls.relname = 'profiles')
  )
ORDER BY ns.nspname, cls.relname, trg.tgname;

-- 6. Definitions and security settings of public functions and auth.users trigger functions
SELECT
  n.nspname AS function_schema,
  p.proname AS function_name,
  p.prosecdef AS is_security_definer,
  p.proconfig AS function_config,
  pg_get_function_identity_arguments(p.oid) AS arguments,
  pg_get_functiondef(p.oid) AS function_definition
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE (
  n.nspname = 'public'
  OR p.oid IN (
    SELECT trg.tgfoid
    FROM pg_trigger trg
    JOIN pg_class cls ON cls.oid = trg.tgrelid
    JOIN pg_namespace ns ON ns.oid = cls.relnamespace
    WHERE NOT trg.tgisinternal
      AND ((ns.nspname = 'auth' AND cls.relname = 'users')
        OR (ns.nspname = 'public' AND cls.relname = 'profiles'))
  )
)
ORDER BY n.nspname, p.proname;

-- 7. Existing Auth users aggregate counts ONLY (no emails, passwords, or PII exposed)
SELECT
  count(*) AS total_auth_users,
  count(*) FILTER (WHERE email_confirmed_at IS NOT NULL) AS confirmed_users,
  count(*) FILTER (WHERE email_confirmed_at IS NULL) AS unconfirmed_users,
  count(*) FILTER (WHERE email IS NOT NULL) AS users_with_email
FROM auth.users;

-- 8. Existing constraints and indexes that could conflict with migration 002
SELECT
  c.relname AS table_name,
  con.conname AS constraint_name,
  con.contype AS constraint_type,
  pg_get_constraintdef(con.oid) AS constraint_definition
FROM pg_constraint con
JOIN pg_class c ON c.oid = con.conrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname IN ('profiles', 'transactions', 'category_budgets', 'savings_goals')
ORDER BY c.relname, con.contype, con.conname;

SELECT
  tablename,
  indexname,
  indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename IN ('profiles', 'transactions', 'category_budgets', 'savings_goals')
ORDER BY tablename, indexname;
