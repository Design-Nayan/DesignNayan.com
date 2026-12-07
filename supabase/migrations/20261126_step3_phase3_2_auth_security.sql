-- =============================================================================
-- DESIGN NAYAN — STEP 3, PHASE 3.2 SECURITY MIGRATION (HARDENED)
-- Purpose:
--   1. SEC-03: Dedicated `public.admin_login_rate_limits` table with RLS
--      (no anon/authenticated access), strict 64-char lowercase hex hash CHECK
--      constraint, indexes, dedicated scheduled cleanup RPC, and atomic
--      PostgreSQL RPC functions (including transaction-advisory-locked pre-auth
--      attempt reservation) for serverless-safe, race-free login rate limiting.
--   2. SEC-04: Dedicated integer `session_version` column on `public.admin_auth`
--      and atomic `increment_admin_session_version` RPC function that raises an
--      explicit exception if the `primary` record is missing.
--
-- Security Hardening Applied:
--   - All SECURITY DEFINER functions use `SET search_path = ''` and fully
--     schema-qualified object & operator/function references (`public.*`, `pg_catalog.*`).
--   - `client_key_hash` is validated against `^[0-9a-f]{64}$` (HMAC-SHA256 hex).
--   - Global expired-record DELETE is separated into `cleanup_expired_admin_login_rate_limits`
--     rather than running on every login check.
--   - `reserve_admin_login_attempt` acquires a transaction-scoped advisory lock
--     `pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_client_key_hash, 0))`
--     BEFORE checking or inserting the row, serializing concurrent first-time
--     reservations even when no row exists yet, and caps `failed_count` so a
--     6th+ request never returns `attempt_allowed = true`.
--
-- Non-Destructive Guarantee:
--   - Does NOT drop or recreate any existing table or data.
--   - Safe and idempotent to apply once.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. SEC-04: Dedicated Session Version Column on `public.admin_auth`
-- -----------------------------------------------------------------------------
ALTER TABLE public.admin_auth
  ADD COLUMN IF NOT EXISTS session_version integer NOT NULL DEFAULT 1;

-- Atomic helper to increment session_version (raises exception if 'primary' record is missing)
CREATE OR REPLACE FUNCTION public.increment_admin_session_version()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_new_version integer;
BEGIN
  UPDATE public.admin_auth
  SET
    session_version = COALESCE(session_version, 1) + 1,
    updated_at = pg_catalog.clock_timestamp()
  WHERE id = 'primary'
  RETURNING session_version INTO v_new_version;

  IF NOT FOUND OR v_new_version IS NULL THEN
    RAISE EXCEPTION 'Primary admin_auth record (id = ''primary'') does not exist.'
      USING ERRCODE = 'P0002';
  END IF;

  RETURN v_new_version;
END;
$$;

REVOKE ALL ON FUNCTION public.increment_admin_session_version() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_admin_session_version() TO service_role;

-- -----------------------------------------------------------------------------
-- 2. SEC-03: Dedicated Login Rate-Limiting Table (`public.admin_login_rate_limits`)
-- -----------------------------------------------------------------------------
-- `client_key_hash` stores a 64-character lowercase hexadecimal HMAC-SHA256 digest.
CREATE TABLE IF NOT EXISTS public.admin_login_rate_limits (
  client_key_hash text PRIMARY KEY,
  failed_count integer NOT NULL DEFAULT 0 CHECK (failed_count >= 0),
  first_failed_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp(),
  last_failed_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp(),
  locked_until timestamptz NULL,
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp(),
  CONSTRAINT chk_admin_login_rate_limits_key_hex
    CHECK (client_key_hash ~ '^[0-9a-f]{64}$')
);

CREATE INDEX IF NOT EXISTS idx_admin_login_rate_limits_updated_at
  ON public.admin_login_rate_limits (updated_at);

CREATE INDEX IF NOT EXISTS idx_admin_login_rate_limits_locked_until
  ON public.admin_login_rate_limits (locked_until);

-- Enable Row-Level Security with ZERO policies for `anon` or `authenticated`
-- (Only `service_role` can read or modify rate-limit state).
ALTER TABLE public.admin_login_rate_limits ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.admin_login_rate_limits FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.admin_login_rate_limits TO service_role;

-- -----------------------------------------------------------------------------
-- 3. SEC-03: Atomic Rate-Limit RPC Functions (`SET search_path = ''`)
-- -----------------------------------------------------------------------------

-- 3A. Read-only check of current lock/backoff state (no global table DELETE on login check)
CREATE OR REPLACE FUNCTION public.check_admin_login_rate_limit(
  p_client_key_hash text,
  p_window_seconds integer DEFAULT 900
)
RETURNS TABLE (
  is_locked boolean,
  remaining_lock_seconds integer,
  failed_count integer,
  progressive_delay_ms integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_row public.admin_login_rate_limits%ROWTYPE;
  v_window interval := pg_catalog.make_interval(secs => GREATEST(60, COALESCE(p_window_seconds, 900)));
BEGIN
  IF p_client_key_hash IS NULL OR p_client_key_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid client_key_hash: expected 64 lowercase hexadecimal characters.'
      USING ERRCODE = '22023';
  END IF;

  SELECT *
  INTO v_row
  FROM public.admin_login_rate_limits
  WHERE client_key_hash = p_client_key_hash;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 0, 0, 0;
    RETURN;
  END IF;

  -- Active lockout check
  IF v_row.locked_until IS NOT NULL AND v_row.locked_until > v_now THEN
    RETURN QUERY SELECT
      true,
      pg_catalog.ceil(pg_catalog.date_part('epoch', v_row.locked_until - v_now))::integer,
      v_row.failed_count,
      0;
    RETURN;
  END IF;

  -- Window or previous lockout expired
  IF (v_row.locked_until IS NOT NULL AND v_row.locked_until <= v_now)
     OR (v_row.last_failed_at < (v_now - v_window)) THEN
    RETURN QUERY SELECT false, 0, 0, 0;
    RETURN;
  END IF;

  -- Progressive delay calculation (500ms, 1000ms, 2000ms, 4000ms)
  RETURN QUERY SELECT
    false,
    0,
    v_row.failed_count,
    CASE
      WHEN v_row.failed_count <= 0 THEN 0
      WHEN v_row.failed_count = 1 THEN 500
      WHEN v_row.failed_count = 2 THEN 1000
      WHEN v_row.failed_count = 3 THEN 2000
      ELSE 4000
    END;
END;
$$;

REVOKE ALL ON FUNCTION public.check_admin_login_rate_limit(text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_admin_login_rate_limit(text, integer) TO service_role;

-- 3B. Atomically reserve a login attempt slot BEFORE password verification
--     - Acquires a transaction-level advisory lock keyed on `p_client_key_hash` so concurrent
--       first-time requests (when no row exists yet in `admin_login_rate_limits`) are strictly
--       serialized before the existence check or INSERT runs.
--     - If already locked (`locked_until > v_now`), immediately returns `attempt_allowed = false`
--       without incrementing `failed_count` beyond `v_max`.
--     - Otherwise atomically increments `failed_count` (1..v_max); on the 5th reservation
--       (`failed_count = v_max`), returns `attempt_allowed = true` AND sets `locked_until = v_now + v_lockout`
--       immediately so any 6th+ concurrent request is rejected with `attempt_allowed = false` before bcrypt.
CREATE OR REPLACE FUNCTION public.reserve_admin_login_attempt(
  p_client_key_hash text,
  p_max_attempts integer DEFAULT 5,
  p_window_seconds integer DEFAULT 900,
  p_lockout_seconds integer DEFAULT 900
)
RETURNS TABLE (
  attempt_allowed boolean,
  is_locked boolean,
  remaining_lock_seconds integer,
  failed_count integer,
  attempts_remaining integer,
  progressive_delay_ms integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_max integer := GREATEST(1, COALESCE(p_max_attempts, 5));
  v_window interval := pg_catalog.make_interval(secs => GREATEST(60, COALESCE(p_window_seconds, 900)));
  v_lockout interval := pg_catalog.make_interval(secs => GREATEST(60, COALESCE(p_lockout_seconds, 900)));
  v_existing public.admin_login_rate_limits%ROWTYPE;
  v_row public.admin_login_rate_limits%ROWTYPE;
  v_next_count integer;
  v_first_failed timestamptz;
  v_locked_until timestamptz;
BEGIN
  IF p_client_key_hash IS NULL OR p_client_key_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid client_key_hash: expected 64 lowercase hexadecimal characters.'
      USING ERRCODE = '22023';
  END IF;

  -- Serialize all concurrent reservation requests for the same `p_client_key_hash`,
  -- including first-time requests where no row exists in `admin_login_rate_limits` yet.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_client_key_hash, 0)
  );

  SELECT *
  INTO v_existing
  FROM public.admin_login_rate_limits
  WHERE client_key_hash = p_client_key_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    v_next_count := 1;
    v_first_failed := v_now;
    v_locked_until := CASE WHEN v_next_count >= v_max THEN v_now + v_lockout ELSE NULL END;

    INSERT INTO public.admin_login_rate_limits (
      client_key_hash,
      failed_count,
      first_failed_at,
      last_failed_at,
      locked_until,
      updated_at
    )
    VALUES (
      p_client_key_hash,
      v_next_count,
      v_first_failed,
      v_now,
      v_locked_until,
      v_now
    )
    RETURNING * INTO v_row;
  ELSE
    -- If already locked from a previous attempt, reject immediately without allowing a 6th attempt
    IF v_existing.locked_until IS NOT NULL AND v_existing.locked_until > v_now THEN
      RETURN QUERY SELECT
        false,
        true,
        pg_catalog.ceil(pg_catalog.date_part('epoch', v_existing.locked_until - v_now))::integer,
        v_existing.failed_count,
        0,
        0;
      RETURN;
    END IF;

    -- Determine whether the previous window or lockout has expired
    IF (v_existing.locked_until IS NOT NULL AND v_existing.locked_until <= v_now)
       OR (v_existing.last_failed_at < (v_now - v_window)) THEN
      v_next_count := 1;
      v_first_failed := v_now;
    ELSE
      v_next_count := v_existing.failed_count + 1;
      v_first_failed := v_existing.first_failed_at;
    END IF;

    -- Defensive guard if an existing row already had failed_count >= v_max without an active locked_until
    IF v_next_count > v_max THEN
      v_locked_until := v_now + v_lockout;
      UPDATE public.admin_login_rate_limits
      SET
        failed_count = v_max,
        locked_until = v_locked_until,
        updated_at = v_now
      WHERE client_key_hash = p_client_key_hash
      RETURNING * INTO v_row;

      RETURN QUERY SELECT
        false,
        true,
        pg_catalog.ceil(pg_catalog.date_part('epoch', v_row.locked_until - v_now))::integer,
        v_row.failed_count,
        0,
        0;
      RETURN;
    END IF;

    v_locked_until := CASE WHEN v_next_count >= v_max THEN v_now + v_lockout ELSE NULL END;

    UPDATE public.admin_login_rate_limits
    SET
      failed_count = v_next_count,
      first_failed_at = v_first_failed,
      last_failed_at = v_now,
      locked_until = v_locked_until,
      updated_at = v_now
    WHERE client_key_hash = p_client_key_hash
    RETURNING * INTO v_row;
  END IF;

  RETURN QUERY SELECT
    true,
    (v_row.locked_until IS NOT NULL AND v_row.locked_until > v_now),
    CASE
      WHEN v_row.locked_until IS NOT NULL AND v_row.locked_until > v_now
      THEN pg_catalog.ceil(pg_catalog.date_part('epoch', v_row.locked_until - v_now))::integer
      ELSE 0
    END,
    v_row.failed_count,
    GREATEST(0, v_max - v_row.failed_count),
    CASE
      WHEN v_row.failed_count <= 1 THEN 0
      WHEN v_row.failed_count = 2 THEN 500
      WHEN v_row.failed_count = 3 THEN 1000
      WHEN v_row.failed_count = 4 THEN 2000
      ELSE 4000
    END;
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_admin_login_attempt(text, integer, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_admin_login_attempt(text, integer, integer, integer) TO service_role;

-- 3C. Atomically record a failed login attempt (standalone failure recording RPC; also serialized via advisory lock)
CREATE OR REPLACE FUNCTION public.record_admin_login_failure(
  p_client_key_hash text,
  p_max_attempts integer DEFAULT 5,
  p_window_seconds integer DEFAULT 900,
  p_lockout_seconds integer DEFAULT 900
)
RETURNS TABLE (
  is_locked boolean,
  remaining_lock_seconds integer,
  failed_count integer,
  attempts_remaining integer,
  progressive_delay_ms integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_max integer := GREATEST(1, COALESCE(p_max_attempts, 5));
  v_window interval := pg_catalog.make_interval(secs => GREATEST(60, COALESCE(p_window_seconds, 900)));
  v_lockout interval := pg_catalog.make_interval(secs => GREATEST(60, COALESCE(p_lockout_seconds, 900)));
  v_row public.admin_login_rate_limits%ROWTYPE;
BEGIN
  IF p_client_key_hash IS NULL OR p_client_key_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid client_key_hash: expected 64 lowercase hexadecimal characters.'
      USING ERRCODE = '22023';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_client_key_hash, 0)
  );

  INSERT INTO public.admin_login_rate_limits AS r (
    client_key_hash,
    failed_count,
    first_failed_at,
    last_failed_at,
    locked_until,
    updated_at
  )
  VALUES (
    p_client_key_hash,
    1,
    v_now,
    v_now,
    CASE WHEN 1 >= v_max THEN v_now + v_lockout ELSE NULL END,
    v_now
  )
  ON CONFLICT (client_key_hash) DO UPDATE
  SET
    failed_count = CASE
      WHEN r.locked_until IS NOT NULL AND r.locked_until > v_now THEN r.failed_count
      WHEN (r.locked_until IS NOT NULL AND r.locked_until <= v_now)
           OR (r.last_failed_at < (v_now - v_window)) THEN 1
      ELSE r.failed_count + 1
    END,
    first_failed_at = CASE
      WHEN (r.locked_until IS NOT NULL AND r.locked_until <= v_now)
           OR (r.last_failed_at < (v_now - v_window)) THEN v_now
      ELSE r.first_failed_at
    END,
    last_failed_at = v_now,
    locked_until = CASE
      WHEN r.locked_until IS NOT NULL AND r.locked_until > v_now THEN r.locked_until
      WHEN (
        CASE
          WHEN (r.locked_until IS NOT NULL AND r.locked_until <= v_now)
               OR (r.last_failed_at < (v_now - v_window)) THEN 1
          ELSE r.failed_count + 1
        END
      ) >= v_max THEN v_now + v_lockout
      ELSE NULL
    END,
    updated_at = v_now
  RETURNING * INTO v_row;

  RETURN QUERY SELECT
    (v_row.locked_until IS NOT NULL AND v_row.locked_until > v_now),
    CASE
      WHEN v_row.locked_until IS NOT NULL AND v_row.locked_until > v_now
      THEN pg_catalog.ceil(pg_catalog.date_part('epoch', v_row.locked_until - v_now))::integer
      ELSE 0
    END,
    v_row.failed_count,
    GREATEST(0, v_max - v_row.failed_count),
    CASE
      WHEN v_row.failed_count <= 1 THEN 500
      WHEN v_row.failed_count = 2 THEN 1000
      WHEN v_row.failed_count = 3 THEN 2000
      ELSE 4000
    END;
END;
$$;

REVOKE ALL ON FUNCTION public.record_admin_login_failure(text, integer, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_admin_login_failure(text, integer, integer, integer) TO service_role;

-- 3D. Reset failure counter after successful login
CREATE OR REPLACE FUNCTION public.reset_admin_login_rate_limit(
  p_client_key_hash text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF p_client_key_hash IS NULL OR p_client_key_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid client_key_hash: expected 64 lowercase hexadecimal characters.'
      USING ERRCODE = '22023';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_client_key_hash, 0)
  );

  DELETE FROM public.admin_login_rate_limits
  WHERE client_key_hash = p_client_key_hash;
END;
$$;

REVOKE ALL ON FUNCTION public.reset_admin_login_rate_limit(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reset_admin_login_rate_limit(text) TO service_role;

-- 3E. Dedicated retention cleanup function (separated from the hot login check path)
--     Recommended scheduling: Supabase `pg_cron` (e.g., hourly `SELECT public.cleanup_expired_admin_login_rate_limits(86400);`)
--     or periodic background maintenance.
CREATE OR REPLACE FUNCTION public.cleanup_expired_admin_login_rate_limits(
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
    DELETE FROM public.admin_login_rate_limits
    WHERE updated_at < (v_now - v_retention)
      AND (locked_until IS NULL OR locked_until < v_now)
    RETURNING 1
  )
  SELECT pg_catalog.count(*)::integer INTO v_deleted_count FROM deleted;

  RETURN COALESCE(v_deleted_count, 0);
END;
$$;

REVOKE ALL ON FUNCTION public.cleanup_expired_admin_login_rate_limits(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_expired_admin_login_rate_limits(integer) TO service_role;

COMMIT;
