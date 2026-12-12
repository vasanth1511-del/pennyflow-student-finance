-- Rollback for 004_must_change_password_rls.sql
DROP POLICY IF EXISTS "Block profiles while password change pending" ON public.profiles;
DROP POLICY IF EXISTS "Block profiles read while password change pending" ON public.profiles;
DROP POLICY IF EXISTS "Block profiles insert while password change pending" ON public.profiles;
DROP POLICY IF EXISTS "Block profiles update while password change pending" ON public.profiles;
DROP POLICY IF EXISTS "Block profiles delete while password change pending" ON public.profiles;
DROP POLICY IF EXISTS "Block transactions while password change pending" ON public.transactions;
DROP POLICY IF EXISTS "Block category_budgets while password change pending" ON public.category_budgets;
DROP POLICY IF EXISTS "Block savings_goals while password change pending" ON public.savings_goals;

DROP FUNCTION IF EXISTS public.is_password_change_required();
DROP FUNCTION IF EXISTS public.is_password_change_required(uuid);

-- Restore original protect_profile_sensitive_columns() without password_change_required check
CREATE OR REPLACE FUNCTION public.protect_profile_sensitive_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_is_trusted boolean := (
    current_user IN ('postgres', 'service_role', 'supabase_admin')
    OR COALESCE(current_setting('role', true), '') = 'service_role'
  );
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NOT v_is_trusted AND (
      NEW.username IS NOT NULL
      OR NEW.recovery_email IS NOT NULL
      OR NEW.recovery_email_verified IS TRUE
      OR NEW.pending_recovery_email IS NOT NULL
    ) THEN
      RAISE EXCEPTION 'Direct inserts with username or recovery email fields are not allowed.'
        USING ERRCODE = '42501';
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    IF NOT v_is_trusted AND (
      NEW.username IS DISTINCT FROM OLD.username
      OR NEW.recovery_email IS DISTINCT FROM OLD.recovery_email
      OR NEW.recovery_email_verified IS DISTINCT FROM OLD.recovery_email_verified
      OR NEW.pending_recovery_email IS DISTINCT FROM OLD.pending_recovery_email
    ) THEN
      RAISE EXCEPTION 'Direct updates to username or recovery email fields are not allowed.'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

ALTER TABLE public.profiles
  DROP COLUMN IF EXISTS password_change_required;
