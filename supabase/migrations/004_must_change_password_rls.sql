-- PennyFlow: Immediate Server-Controlled Account Lock for Mandatory Password Change
-- Blocks both newly-minted JWTs (app_metadata.must_change_password = true) AND
-- previously-issued access-token JWTs immediately via public.profiles.password_change_required.

-- 1. Add server-controlled lock column to public.profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS password_change_required boolean NOT NULL DEFAULT false;

-- 2. Extend profile column protection trigger so clients cannot modify password_change_required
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
      OR NEW.password_change_required IS TRUE
    ) THEN
      RAISE EXCEPTION 'Direct inserts with protected profile fields are not allowed.'
        USING ERRCODE = '42501';
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    IF NOT v_is_trusted AND (
      NEW.username IS DISTINCT FROM OLD.username
      OR NEW.recovery_email IS DISTINCT FROM OLD.recovery_email
      OR NEW.recovery_email_verified IS DISTINCT FROM OLD.recovery_email_verified
      OR NEW.pending_recovery_email IS DISTINCT FROM OLD.pending_recovery_email
      OR NEW.password_change_required IS DISTINCT FROM OLD.password_change_required
    ) THEN
      RAISE EXCEPTION 'Direct updates to protected profile fields are not allowed.'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- 3. Drop any existing lock policies FIRST so no policy depends on is_password_change_required(uuid)
DROP POLICY IF EXISTS "Block profiles while password change pending" ON public.profiles;
DROP POLICY IF EXISTS "Block profiles read while password change pending" ON public.profiles;
DROP POLICY IF EXISTS "Block profiles insert while password change pending" ON public.profiles;
DROP POLICY IF EXISTS "Block profiles update while password change pending" ON public.profiles;
DROP POLICY IF EXISTS "Block profiles delete while password change pending" ON public.profiles;
DROP POLICY IF EXISTS "Block transactions while password change pending" ON public.transactions;
DROP POLICY IF EXISTS "Block category_budgets while password change pending" ON public.category_budgets;
DROP POLICY IF EXISTS "Block savings_goals while password change pending" ON public.savings_goals;

-- 4. Now safely drop old UUID-parameterized helper and create zero-argument helper
-- Fails closed (returns true) if the user's profile row is missing.
DROP FUNCTION IF EXISTS public.is_password_change_required(uuid);
CREATE OR REPLACE FUNCTION public.is_password_change_required()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT p.password_change_required FROM public.profiles p WHERE p.id = auth.uid()),
    true
  );
$$;

REVOKE ALL ON FUNCTION public.is_password_change_required() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_password_change_required() TO authenticated, service_role;

-- 5. RESTRICTIVE RLS policies on all 4 user-owned tables (combine with AND alongside existing policies)
CREATE POLICY "Block profiles read while password change pending"
  ON public.profiles
  AS RESTRICTIVE
  FOR SELECT
  TO authenticated
  USING (
    NOT public.is_password_change_required()
    AND COALESCE((auth.jwt() -> 'app_metadata' ->> 'must_change_password')::boolean, false) = false
  );

-- Block all direct client-side profile inserts: legitimate profile creation runs server-side
-- via service_role (finalize_signup_profile / set-username), preventing old-JWT profile recreation.
CREATE POLICY "Block profiles insert while password change pending"
  ON public.profiles
  AS RESTRICTIVE
  FOR INSERT
  TO authenticated
  WITH CHECK (false);

CREATE POLICY "Block profiles update while password change pending"
  ON public.profiles
  AS RESTRICTIVE
  FOR UPDATE
  TO authenticated
  USING (
    NOT public.is_password_change_required()
    AND COALESCE((auth.jwt() -> 'app_metadata' ->> 'must_change_password')::boolean, false) = false
  )
  WITH CHECK (
    NOT public.is_password_change_required()
    AND COALESCE((auth.jwt() -> 'app_metadata' ->> 'must_change_password')::boolean, false) = false
  );

CREATE POLICY "Block profiles delete while password change pending"
  ON public.profiles
  AS RESTRICTIVE
  FOR DELETE
  TO authenticated
  USING (
    NOT public.is_password_change_required()
    AND COALESCE((auth.jwt() -> 'app_metadata' ->> 'must_change_password')::boolean, false) = false
  );

CREATE POLICY "Block transactions while password change pending"
  ON public.transactions
  AS RESTRICTIVE
  FOR ALL
  TO authenticated
  USING (
    NOT public.is_password_change_required()
    AND COALESCE((auth.jwt() -> 'app_metadata' ->> 'must_change_password')::boolean, false) = false
  )
  WITH CHECK (
    NOT public.is_password_change_required()
    AND COALESCE((auth.jwt() -> 'app_metadata' ->> 'must_change_password')::boolean, false) = false
  );

CREATE POLICY "Block category_budgets while password change pending"
  ON public.category_budgets
  AS RESTRICTIVE
  FOR ALL
  TO authenticated
  USING (
    NOT public.is_password_change_required()
    AND COALESCE((auth.jwt() -> 'app_metadata' ->> 'must_change_password')::boolean, false) = false
  )
  WITH CHECK (
    NOT public.is_password_change_required()
    AND COALESCE((auth.jwt() -> 'app_metadata' ->> 'must_change_password')::boolean, false) = false
  );

CREATE POLICY "Block savings_goals while password change pending"
  ON public.savings_goals
  AS RESTRICTIVE
  FOR ALL
  TO authenticated
  USING (
    NOT public.is_password_change_required()
    AND COALESCE((auth.jwt() -> 'app_metadata' ->> 'must_change_password')::boolean, false) = false
  )
  WITH CHECK (
    NOT public.is_password_change_required()
    AND COALESCE((auth.jwt() -> 'app_metadata' ->> 'must_change_password')::boolean, false) = false
  );
