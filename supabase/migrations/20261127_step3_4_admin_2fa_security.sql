-- =============================================================================
-- DESIGN NAYAN — STEP 3.4 SECURITY MIGRATION
-- Purpose (Genuine Server-Side Two-Factor Authentication — SEC-02 / SEC-3.1-2FA):
--   1. Add server-only 2FA columns to `public.admin_auth`:
--      - `totp_enabled` (boolean, default false)
--      - `totp_secret_encrypted` (text, AES-256-GCM encrypted active TOTP secret)
--      - `totp_pending_secret_encrypted` (text, AES-256-GCM encrypted pending enrollment secret)
--      - `totp_pending_expires_at` (timestamptz, expiration for pending enrollment secret)
--      - `totp_recovery_code_hashes` (text[], SHA-256 / HMAC-SHA256 digests of single-use recovery codes)
--      - `totp_last_verified_step` (bigint, last accepted 30-second TOTP time-step to prevent RFC 6238 code replay)
--   2. Enforce Row-Level Security on `public.admin_auth` with zero access for
--      `PUBLIC`, `anon`, and `authenticated` roles (service_role only).
--   3. Create atomic `SECURITY DEFINER` (`SET search_path = ''`) RPC functions:
--      - `public.consume_admin_totp_step(p_time_step bigint)`: atomically verifies
--        and updates `totp_last_verified_step` so the same 6-digit TOTP code
--        cannot be replayed within its 30-second validity window.
--      - `public.consume_admin_recovery_code_hash(p_code_hash text)`: atomically
--        verifies and removes a single-use recovery code hash from
--        `totp_recovery_code_hashes`.
--
-- Non-Destructive Guarantee:
--   - Does NOT drop or overwrite any existing `public.admin_auth` row or password hash.
--   - Compatible with `20261126_step3_phase3_2_auth_security.sql` (`session_version`).
--   - Safe and idempotent to run once.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Add Server-Side 2FA Columns to `public.admin_auth`
-- -----------------------------------------------------------------------------
ALTER TABLE public.admin_auth
  ADD COLUMN IF NOT EXISTS totp_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS totp_secret_encrypted text NULL,
  ADD COLUMN IF NOT EXISTS totp_pending_secret_encrypted text NULL,
  ADD COLUMN IF NOT EXISTS totp_pending_expires_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS totp_recovery_code_hashes text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS totp_last_verified_step bigint NULL;

ALTER TABLE public.admin_auth ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.admin_auth FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.admin_auth TO service_role;

-- -----------------------------------------------------------------------------
-- 2. Atomic TOTP Time-Step Replay-Prevention RPC (`SET search_path = ''`)
-- -----------------------------------------------------------------------------
-- Ensures a valid 6-digit TOTP code for time-step `p_time_step` can be used at
-- most ONCE, preventing replay of a captured code within the same 30s window.
CREATE OR REPLACE FUNCTION public.consume_admin_totp_step(
  p_time_step bigint
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_last_step bigint;
BEGIN
  IF p_time_step IS NULL OR p_time_step <= 0 THEN
    RAISE EXCEPTION 'Invalid TOTP time step.'
      USING ERRCODE = '22023';
  END IF;

  SELECT totp_last_verified_step
  INTO v_last_step
  FROM public.admin_auth
  WHERE id = 'primary'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Primary admin_auth record (id = ''primary'') does not exist.'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_last_step IS NOT NULL AND p_time_step <= v_last_step THEN
    RETURN false;
  END IF;

  UPDATE public.admin_auth
  SET totp_last_verified_step = p_time_step
  WHERE id = 'primary';

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_admin_totp_step(bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_admin_totp_step(bigint) TO service_role;

-- -----------------------------------------------------------------------------
-- 3. Atomic Single-Use Recovery Code Consumption RPC (`SET search_path = ''`)
-- -----------------------------------------------------------------------------
-- Atomically checks if `p_code_hash` (64-char lowercase hex HMAC-SHA256 digest)
-- is present in `totp_recovery_code_hashes` for `id = 'primary'` and removes it
-- in a single row-locked transaction so a recovery code can never be used twice.
CREATE OR REPLACE FUNCTION public.consume_admin_recovery_code_hash(
  p_code_hash text
)
RETURNS TABLE (
  consumed boolean,
  remaining_codes integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_hashes text[];
  v_updated text[];
BEGIN
  IF p_code_hash IS NULL OR p_code_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid recovery code hash: expected 64 lowercase hexadecimal characters.'
      USING ERRCODE = '22023';
  END IF;

  SELECT COALESCE(totp_recovery_code_hashes, '{}'::text[])
  INTO v_hashes
  FROM public.admin_auth
  WHERE id = 'primary'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Primary admin_auth record (id = ''primary'') does not exist.'
      USING ERRCODE = 'P0002';
  END IF;

  IF NOT (p_code_hash = ANY(v_hashes)) THEN
    RETURN QUERY SELECT false, COALESCE(pg_catalog.array_length(v_hashes, 1), 0);
    RETURN;
  END IF;

  v_updated := pg_catalog.array_remove(v_hashes, p_code_hash);

  UPDATE public.admin_auth
  SET totp_recovery_code_hashes = v_updated
  WHERE id = 'primary';

  RETURN QUERY SELECT true, COALESCE(pg_catalog.array_length(v_updated, 1), 0);
END;
$$;

REVOKE ALL ON FUNCTION public.consume_admin_recovery_code_hash(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_admin_recovery_code_hash(text) TO service_role;

COMMIT;
