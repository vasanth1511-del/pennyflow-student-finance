-- Optional Rollback Script: removes username-auth additions without touching existing users or finance data.

DROP TRIGGER IF EXISTS trg_protect_profile_sensitive_columns ON public.profiles;
DROP FUNCTION IF EXISTS public.protect_profile_sensitive_columns();
DROP FUNCTION IF EXISTS public.increment_otp_attempt(uuid);
DROP FUNCTION IF EXISTS public.resolve_verified_recovery_account(text);
DROP FUNCTION IF EXISTS public.promote_pending_recovery_email(uuid, uuid);
DROP FUNCTION IF EXISTS public.claim_pending_recovery_email(uuid, text);
DROP FUNCTION IF EXISTS public.resolve_login_user_id(text);
DROP FUNCTION IF EXISTS public.finalize_signup_profile(uuid, text, text, text);
DROP FUNCTION IF EXISTS public.check_and_increment_rate_limit(text, integer, integer);

DROP TABLE IF EXISTS public.orphaned_auth_users;
DROP TABLE IF EXISTS public.rate_limits;
DROP TABLE IF EXISTS public.auth_tokens;
DROP TABLE IF EXISTS public.email_claims;

DROP INDEX IF EXISTS public.profiles_recovery_email_lower_uidx;
DROP INDEX IF EXISTS public.profiles_username_lower_uidx;
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_username_format_chk;

ALTER TABLE public.profiles
  DROP COLUMN IF EXISTS pending_recovery_email,
  DROP COLUMN IF EXISTS recovery_email_verified,
  DROP COLUMN IF EXISTS recovery_email,
  DROP COLUMN IF EXISTS username;
