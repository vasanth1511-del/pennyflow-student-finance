-- Step 2: Additive, non-destructive migration for username-based authentication.
-- Preserves all existing auth.users, profiles, transactions, category_budgets, and savings_goals.

-- 1. Extend public.profiles with username & recovery-email fields
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS username text,
  ADD COLUMN IF NOT EXISTS recovery_email text,
  ADD COLUMN IF NOT EXISTS recovery_email_verified boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS pending_recovery_email text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'profiles_username_format_chk'
      AND conrelid = 'public.profiles'::regclass
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_username_format_chk
      CHECK (
        username IS NULL
        OR (char_length(trim(username)) BETWEEN 3 AND 24 AND username ~ '^[a-zA-Z0-9_]+$')
      );
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_lower_uidx
  ON public.profiles (lower(trim(username)))
  WHERE username IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_recovery_email_lower_uidx
  ON public.profiles (lower(trim(recovery_email)))
  WHERE recovery_email IS NOT NULL;

-- 2. Cross-table concurrency-safe email claims registry (server-only)
CREATE TABLE IF NOT EXISTS public.email_claims (
  email_normalized text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('legacy_auth', 'recovery', 'pending_recovery')),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.email_claims ENABLE ROW LEVEL SECURITY;

-- Backfill legacy auth.users emails (respecting email_confirmed_at)
INSERT INTO public.email_claims (email_normalized, user_id, kind)
SELECT lower(trim(u.email)), u.id, 'legacy_auth'
FROM auth.users u
WHERE u.email IS NOT NULL
  AND u.email NOT LIKE '%@users.pennyflow.internal'
ON CONFLICT (email_normalized) DO NOTHING;

UPDATE public.profiles p
SET
  recovery_email = lower(trim(u.email)),
  recovery_email_verified = (u.email_confirmed_at IS NOT NULL)
FROM auth.users u
WHERE p.id = u.id
  AND u.email IS NOT NULL
  AND u.email NOT LIKE '%@users.pennyflow.internal'
  AND p.recovery_email IS NULL;

-- 3. Server-only OTP tokens table
CREATE TABLE IF NOT EXISTS public.auth_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  token_hash text NOT NULL,
  purpose text NOT NULL CHECK (purpose IN ('verify_recovery', 'password_reset')),
  attempts integer NOT NULL DEFAULT 0,
  max_attempts integer NOT NULL DEFAULT 5,
  processing_at timestamptz,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS auth_tokens_user_purpose_idx
  ON public.auth_tokens (user_id, purpose, created_at DESC);

ALTER TABLE public.auth_tokens ENABLE ROW LEVEL SECURITY;

-- 4. Server-only atomic rate-limits table
CREATE TABLE IF NOT EXISTS public.rate_limits (
  key text PRIMARY KEY,
  count integer NOT NULL,
  window_start timestamptz NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

-- 5. Server-only orphaned Auth user reconciliation queue
CREATE TABLE IF NOT EXISTS public.orphaned_auth_users (
  user_id uuid PRIMARY KEY,
  reason text NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.orphaned_auth_users ENABLE ROW LEVEL SECURITY;

-- 6. Server-only RPCs (SECURITY DEFINER, service_role only)

CREATE OR REPLACE FUNCTION public.check_and_increment_rate_limit(
  p_key text,
  p_window_seconds integer,
  p_max_hits integer
)
RETURNS TABLE(allowed boolean, remaining integer, retry_after_seconds integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer;
  v_window_start timestamptz;
BEGIN
  INSERT INTO public.rate_limits (key, count, window_start, updated_at)
  VALUES (p_key, 1, now(), now())
  ON CONFLICT (key) DO UPDATE
  SET
    count = CASE
      WHEN public.rate_limits.window_start + make_interval(secs => p_window_seconds) <= now() THEN 1
      ELSE public.rate_limits.count + 1
    END,
    window_start = CASE
      WHEN public.rate_limits.window_start + make_interval(secs => p_window_seconds) <= now() THEN now()
      ELSE public.rate_limits.window_start
    END,
    updated_at = now()
  RETURNING public.rate_limits.count, public.rate_limits.window_start
  INTO v_count, v_window_start;

  allowed := (v_count <= p_max_hits);
  remaining := GREATEST(0, p_max_hits - v_count);
  retry_after_seconds := GREATEST(
    1,
    CEIL(EXTRACT(EPOCH FROM (v_window_start + make_interval(secs => p_window_seconds) - now())))::integer
  );
  RETURN NEXT;
END;
$$;

CREATE OR REPLACE FUNCTION public.finalize_signup_profile(
  p_user_id uuid,
  p_display_name text,
  p_username text,
  p_pending_email text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_username text := lower(trim(p_username));
  v_email text := CASE WHEN p_pending_email IS NOT NULL AND trim(p_pending_email) <> '' THEN lower(trim(p_pending_email)) ELSE NULL END;
BEGIN
  IF v_email IS NOT NULL THEN
    INSERT INTO public.email_claims (email_normalized, user_id, kind)
    VALUES (v_email, p_user_id, 'pending_recovery');
  END IF;

  INSERT INTO public.profiles (
    id, display_name, username, recovery_email, recovery_email_verified, pending_recovery_email, currency, monthly_budget
  )
  VALUES (
    p_user_id, trim(p_display_name), v_username, NULL, false, v_email, 'INR', 0
  )
  ON CONFLICT (id) DO UPDATE
  SET
    display_name = EXCLUDED.display_name,
    username = COALESCE(public.profiles.username, EXCLUDED.username),
    pending_recovery_email = COALESCE(public.profiles.pending_recovery_email, EXCLUDED.pending_recovery_email);
END;
$$;

CREATE OR REPLACE FUNCTION public.resolve_login_user_id(p_identifier text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_id text := lower(trim(p_identifier));
  v_uid uuid;
BEGIN
  SELECT p.id INTO v_uid
  FROM public.profiles p
  WHERE lower(trim(p.username)) = v_id
  LIMIT 1;

  IF v_uid IS NOT NULL THEN
    RETURN v_uid;
  END IF;

  SELECT u.id INTO v_uid
  FROM auth.users u
  WHERE lower(trim(u.email)) = v_id
    AND u.email NOT LIKE '%@users.pennyflow.internal'
  LIMIT 1;

  RETURN v_uid;
END;
$$;

CREATE OR REPLACE FUNCTION public.claim_pending_recovery_email(
  p_user_id uuid,
  p_email text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email text := lower(trim(p_email));
BEGIN
  -- Release only this user's prior unverified pending_recovery claim
  DELETE FROM public.email_claims
  WHERE user_id = p_user_id AND kind = 'pending_recovery';

  INSERT INTO public.email_claims (email_normalized, user_id, kind)
  VALUES (v_email, p_user_id, 'pending_recovery')
  ON CONFLICT (email_normalized) DO UPDATE
  SET kind = CASE
    WHEN public.email_claims.user_id = p_user_id THEN public.email_claims.kind
    ELSE public.email_claims.kind
  END;

  -- If owned by another user, raise unique_violation
  IF EXISTS (
    SELECT 1 FROM public.email_claims
    WHERE email_normalized = v_email AND user_id <> p_user_id
  ) THEN
    RAISE EXCEPTION 'Email already claimed' USING ERRCODE = '23505';
  END IF;

  UPDATE public.profiles
  SET pending_recovery_email = v_email
  WHERE id = p_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.promote_pending_recovery_email(
  p_user_id uuid,
  p_token_id uuid
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pending text;
BEGIN
  SELECT pending_recovery_email INTO v_pending
  FROM public.profiles
  WHERE id = p_user_id
  FOR UPDATE;

  IF v_pending IS NULL THEN
    RAISE EXCEPTION 'No pending recovery email found';
  END IF;

  -- Remove superseded recovery/legacy_auth claim for this user (other than the new email)
  DELETE FROM public.email_claims
  WHERE user_id = p_user_id
    AND kind IN ('recovery', 'legacy_auth')
    AND email_normalized <> lower(trim(v_pending));

  UPDATE public.email_claims
  SET kind = 'recovery'
  WHERE user_id = p_user_id AND email_normalized = lower(trim(v_pending));

  UPDATE public.profiles
  SET
    recovery_email = lower(trim(v_pending)),
    recovery_email_verified = true,
    pending_recovery_email = NULL
  WHERE id = p_user_id;

  UPDATE public.auth_tokens
  SET used_at = now()
  WHERE id = p_token_id;

  RETURN lower(trim(v_pending));
END;
$$;

CREATE OR REPLACE FUNCTION public.resolve_verified_recovery_account(p_identifier text)
RETURNS TABLE(user_id uuid, recovery_email text, username text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id text := lower(trim(p_identifier));
BEGIN
  RETURN QUERY
  SELECT p.id, p.recovery_email, p.username
  FROM public.profiles p
  WHERE p.recovery_email_verified = true
    AND p.recovery_email IS NOT NULL
    AND (lower(trim(p.username)) = v_id OR lower(trim(p.recovery_email)) = v_id)
  LIMIT 1;
END;
$$;

-- Protect sensitive profile columns from direct client INSERT and UPDATE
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

DROP TRIGGER IF EXISTS trg_protect_profile_sensitive_columns ON public.profiles;
CREATE TRIGGER trg_protect_profile_sensitive_columns
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_sensitive_columns();

-- Atomic OTP attempt increment (prevents concurrent brute-force races)
CREATE OR REPLACE FUNCTION public.increment_otp_attempt(p_token_id uuid)
RETURNS TABLE(attempts integer, max_attempts integer, locked boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  UPDATE public.auth_tokens t
  SET
    attempts = t.attempts + 1,
    used_at = CASE WHEN t.attempts + 1 >= t.max_attempts THEN now() ELSE t.used_at END
  WHERE t.id = p_token_id
    AND t.used_at IS NULL
  RETURNING t.attempts, t.max_attempts, (t.attempts >= t.max_attempts);
END;
$$;

-- Restrict RPCs strictly to service_role
REVOKE ALL ON FUNCTION public.check_and_increment_rate_limit(text, integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.finalize_signup_profile(uuid, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.resolve_login_user_id(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_pending_recovery_email(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.promote_pending_recovery_email(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.resolve_verified_recovery_account(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.increment_otp_attempt(uuid) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.check_and_increment_rate_limit(text, integer, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.finalize_signup_profile(uuid, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.resolve_login_user_id(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.claim_pending_recovery_email(uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.promote_pending_recovery_email(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.resolve_verified_recovery_account(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.increment_otp_attempt(uuid) TO service_role;
