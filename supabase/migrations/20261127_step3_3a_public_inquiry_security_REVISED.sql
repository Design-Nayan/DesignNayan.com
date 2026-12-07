-- =============================================================================
-- DESIGN NAYAN — STEP 3.3-A SECURITY MIGRATION (REVISED FOR OWNER APPROVAL)
-- Revision Note (Step 3.2A):
--   - Tightened line 212 from `REVOKE INSERT, SELECT, UPDATE, DELETE` to
--     `REVOKE ALL ON TABLE public.inquiries FROM PUBLIC, anon, authenticated;`
--     so residual `TRUNCATE`, `REFERENCES`, and `TRIGGER` grants are also
--     revoked from public client roles.
--   - Original file `20261127_step3_3a_public_inquiry_security.sql` left intact.
--
-- Purpose (SEC-3.3-01: Secure Public Inquiry Submissions):
--   1. Create dedicated rate-limiting table `public.public_inquiry_rate_limits`
--      with RLS enabled (zero anon/authenticated access) and a strict 64-char
--      lowercase hexadecimal HMAC-SHA256 key constraint.
--   2. Create atomic, transaction-advisory-locked PostgreSQL RPC function
--      `public.reserve_public_inquiry_submission` enforcing a maximum of
--      5 public inquiry submissions per IP hash per 15-minute (900s) window.
--   3. Create dedicated retention cleanup RPC
--      `public.cleanup_expired_public_inquiry_rate_limits`.
--   4. Revoke ALL direct privileges from `PUBLIC`, `anon`, and `authenticated`
--      and drop permissive anonymous INSERT RLS policies on `public.inquiries`
--      so all public inquiries must pass through the validated, rate-limited
--      `serverSubmitPublicInquiry` Server Action.
--
-- Assumptions & Non-Destructive Guarantee:
--   - Does NOT drop or alter existing columns or rows in `public.inquiries`.
--   - Preserves `service_role` full access so `serverSubmitPublicInquiry`
--     and Admin Panel inquiry read/update/delete actions continue working.
--   - Safe and idempotent to run once.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Dedicated Public Inquiry Rate-Limiting Table
-- -----------------------------------------------------------------------------
-- `client_key_hash` stores a 64-character lowercase hexadecimal HMAC-SHA256
-- digest of the normalized client IP (never raw client IP addresses).
CREATE TABLE IF NOT EXISTS public.public_inquiry_rate_limits (
  client_key_hash text PRIMARY KEY,
  submission_count integer NOT NULL DEFAULT 0 CHECK (submission_count >= 0),
  window_started_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp(),
  last_submitted_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp(),
  CONSTRAINT chk_public_inquiry_rate_limits_key_hex
    CHECK (client_key_hash ~ '^[0-9a-f]{64}$')
);

CREATE INDEX IF NOT EXISTS idx_public_inquiry_rate_limits_updated_at
  ON public.public_inquiry_rate_limits (updated_at);

ALTER TABLE public.public_inquiry_rate_limits ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.public_inquiry_rate_limits FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.public_inquiry_rate_limits TO service_role;

-- -----------------------------------------------------------------------------
-- 2. Atomic Public Inquiry Rate-Limit Reservation RPC (`SET search_path = ''`)
-- -----------------------------------------------------------------------------
-- Policy: Maximum `p_max_submissions` (default 5) submissions per `p_client_key_hash`
-- within a fixed `p_window_seconds` (default 900s = 15 minutes) window.
-- Uses `pg_advisory_xact_lock` to serialize concurrent first-time requests even
-- when no row exists yet for `p_client_key_hash`.
CREATE OR REPLACE FUNCTION public.reserve_public_inquiry_submission(
  p_client_key_hash text,
  p_max_submissions integer DEFAULT 5,
  p_window_seconds integer DEFAULT 900
)
RETURNS TABLE (
  submission_allowed boolean,
  current_count integer,
  remaining_submissions integer,
  retry_after_seconds integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_max integer := GREATEST(1, COALESCE(p_max_submissions, 5));
  v_window interval := pg_catalog.make_interval(secs => GREATEST(60, COALESCE(p_window_seconds, 900)));
  v_existing public.public_inquiry_rate_limits%ROWTYPE;
  v_row public.public_inquiry_rate_limits%ROWTYPE;
  v_next_count integer;
BEGIN
  IF p_client_key_hash IS NULL OR p_client_key_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid client_key_hash: expected 64 lowercase hexadecimal characters.'
      USING ERRCODE = '22023';
  END IF;

  -- Serialize concurrent inquiry submissions for the same IP hash
  -- (namespace-prefixed so inquiry locks never collide with admin login locks).
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('public_inquiry_rl:' || p_client_key_hash, 0)
  );

  SELECT *
  INTO v_existing
  FROM public.public_inquiry_rate_limits
  WHERE client_key_hash = p_client_key_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.public_inquiry_rate_limits (
      client_key_hash,
      submission_count,
      window_started_at,
      last_submitted_at,
      updated_at
    )
    VALUES (
      p_client_key_hash,
      1,
      v_now,
      v_now,
      v_now
    )
    RETURNING * INTO v_row;

    RETURN QUERY SELECT
      true,
      v_row.submission_count,
      GREATEST(0, v_max - v_row.submission_count),
      0;
    RETURN;
  END IF;

  -- Check if the active 15-minute window has elapsed
  IF v_existing.window_started_at <= (v_now - v_window) THEN
    UPDATE public.public_inquiry_rate_limits
    SET
      submission_count = 1,
      window_started_at = v_now,
      last_submitted_at = v_now,
      updated_at = v_now
    WHERE client_key_hash = p_client_key_hash
    RETURNING * INTO v_row;

    RETURN QUERY SELECT
      true,
      v_row.submission_count,
      GREATEST(0, v_max - v_row.submission_count),
      0;
    RETURN;
  END IF;

  -- Active window has NOT elapsed: enforce the 5-submission cap
  IF v_existing.submission_count >= v_max THEN
    RETURN QUERY SELECT
      false,
      v_existing.submission_count,
      0,
      GREATEST(
        1,
        pg_catalog.ceil(
          pg_catalog.date_part('epoch', (v_existing.window_started_at + v_window) - v_now)
        )::integer
      );
    RETURN;
  END IF;

  v_next_count := v_existing.submission_count + 1;

  UPDATE public.public_inquiry_rate_limits
  SET
    submission_count = v_next_count,
    last_submitted_at = v_now,
    updated_at = v_now
  WHERE client_key_hash = p_client_key_hash
  RETURNING * INTO v_row;

  RETURN QUERY SELECT
    true,
    v_row.submission_count,
    GREATEST(0, v_max - v_row.submission_count),
    0;
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_public_inquiry_submission(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_public_inquiry_submission(text, integer, integer) TO service_role;

-- -----------------------------------------------------------------------------
-- 3. Dedicated Retention Cleanup RPC (`SET search_path = ''`)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cleanup_expired_public_inquiry_rate_limits(
  p_retention_seconds integer DEFAULT 86400
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_retention interval := pg_catalog.make_interval(secs => GREATEST(900, COALESCE(p_retention_seconds, 86400)));
  v_deleted_count integer := 0;
BEGIN
  WITH deleted AS (
    DELETE FROM public.public_inquiry_rate_limits
    WHERE updated_at < (v_now - v_retention)
    RETURNING 1
  )
  SELECT pg_catalog.count(*)::integer INTO v_deleted_count FROM deleted;

  RETURN COALESCE(v_deleted_count, 0);
END;
$$;

REVOKE ALL ON FUNCTION public.cleanup_expired_public_inquiry_rate_limits(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_expired_public_inquiry_rate_limits(integer) TO service_role;

-- -----------------------------------------------------------------------------
-- 4. Revoke Direct Public Privileges & Anonymous INSERT Policy on `public.inquiries`
-- -----------------------------------------------------------------------------
ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;

-- Revoke ALL direct table-level privileges (including TRUNCATE, REFERENCES, TRIGGER)
-- from public client roles while preserving full `service_role` access.
REVOKE ALL ON TABLE public.inquiries FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.inquiries TO service_role;

-- Dynamically drop any permissive INSERT or ALL RLS policies on `public.inquiries`
-- that previously allowed direct anonymous browser inserts via PostgREST.
DO $$
DECLARE
  v_pol record;
BEGIN
  FOR v_pol IN
    SELECT policyname
    FROM pg_catalog.pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'inquiries'
      AND cmd IN ('INSERT', 'ALL')
  LOOP
    EXECUTE pg_catalog.format('DROP POLICY IF EXISTS %I ON public.inquiries', v_pol.policyname);
  END LOOP;
END;
$$;

COMMIT;
