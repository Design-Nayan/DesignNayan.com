-- =============================================================================
-- DESIGN NAYAN — STEP 4 SECURITY & DATA CONSISTENCY MIGRATION (REVISED FOR OWNER APPROVAL)
-- Revision Note (Step 5.2):
--   - Preserves both original atomic financial RPCs byte-for-byte.
--   - Adds Section 3 explicit table-level RLS enablement, `REVOKE ALL` from
--     `PUBLIC`, `anon`, and `authenticated`, and `GRANT ALL` to `service_role`
--     for both `public.financial_records` and `public.financial_logs`.
--   - Original file `20261127_step4_atomic_financial_mutations.sql` left intact.
--
-- Purpose (FIN-02: Atomic Financial Record & Audit Log Persistence):
--   1. Create `public.upsert_financial_record_with_log(...)` so creating or editing
--      a `public.financial_records` row and inserting its corresponding
--      `ADDED` / `EDITED` row in `public.financial_logs` execute atomically
--      within a single PostgreSQL transaction.
--   2. Create `public.delete_financial_record_with_log(...)` so deleting a
--      `public.financial_records` row and inserting its corresponding `DELETED`
--      audit row in `public.financial_logs` execute atomically within a single
--      PostgreSQL transaction while preserving deleted-record audit history.
--   3. Enforce RLS and revoke all direct table privileges from `PUBLIC`, `anon`,
--      and `authenticated` on `public.financial_records` and `public.financial_logs`
--      while preserving full `service_role` access.
--
-- Security Hardening Applied:
--   - Both functions use `SECURITY DEFINER` with `SET search_path = ''` and
--     fully schema-qualified object references (`public.*`, `pg_catalog.*`).
--   - `REVOKE ALL` from `PUBLIC`, `anon`, and `authenticated`.
--   - `GRANT EXECUTE` exclusively to `service_role`.
--
-- Non-Destructive Guarantee:
--   - Does NOT drop or alter any existing columns or rows in
--     `public.financial_records` or `public.financial_logs`.
--   - Safe and idempotent to run once.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Atomic Financial Record Upsert + Audit Log Insert RPC (`ADDED` / `EDITED`)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.upsert_financial_record_with_log(
  p_id text,
  p_amount numeric,
  p_total_amount numeric,
  p_pending_amount numeric,
  p_payment_status text,
  p_due_date text,
  p_category text,
  p_client_name text,
  p_client_phone text,
  p_project_details text,
  p_date text,
  p_payment_method text,
  p_log_id text,
  p_log_action text,
  p_log_description text,
  p_log_timestamp text,
  p_log_iso_date timestamptz DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF p_id IS NULL OR pg_catalog.btrim(p_id) = '' THEN
    RAISE EXCEPTION 'Transaction id is required.'
      USING ERRCODE = '22023';
  END IF;

  IF p_amount IS NULL OR p_amount < 0 OR p_total_amount IS NULL OR p_total_amount < p_amount THEN
    RAISE EXCEPTION 'Invalid financial amounts: total_amount must be >= amount and non-negative.'
      USING ERRCODE = '22023';
  END IF;

  IF p_log_id IS NULL OR pg_catalog.btrim(p_log_id) = '' THEN
    RAISE EXCEPTION 'Audit log id is required.'
      USING ERRCODE = '22023';
  END IF;

  IF p_log_action IS NULL OR p_log_action NOT IN ('ADDED', 'EDITED') THEN
    RAISE EXCEPTION 'Invalid audit log action for upsert: expected ADDED or EDITED.'
      USING ERRCODE = '22023';
  END IF;

  IF p_log_description IS NULL OR pg_catalog.btrim(p_log_description) = '' THEN
    RAISE EXCEPTION 'Audit log description is required.'
      USING ERRCODE = '22023';
  END IF;

  IF p_log_timestamp IS NULL OR pg_catalog.btrim(p_log_timestamp) = '' THEN
    RAISE EXCEPTION 'Audit log timestamp is required.'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.financial_records (
    id,
    amount,
    total_amount,
    pending_amount,
    payment_status,
    due_date,
    category,
    client_name,
    client_phone,
    project_details,
    date,
    payment_method
  )
  VALUES (
    p_id,
    p_amount,
    p_total_amount,
    p_pending_amount,
    p_payment_status,
    p_due_date,
    p_category,
    p_client_name,
    p_client_phone,
    p_project_details,
    p_date,
    p_payment_method
  )
  ON CONFLICT (id) DO UPDATE SET
    amount = EXCLUDED.amount,
    total_amount = EXCLUDED.total_amount,
    pending_amount = EXCLUDED.pending_amount,
    payment_status = EXCLUDED.payment_status,
    due_date = EXCLUDED.due_date,
    category = EXCLUDED.category,
    client_name = EXCLUDED.client_name,
    client_phone = EXCLUDED.client_phone,
    project_details = EXCLUDED.project_details,
    date = EXCLUDED.date,
    payment_method = EXCLUDED.payment_method;

  INSERT INTO public.financial_logs (
    id,
    action,
    description,
    timestamp,
    iso_date
  )
  VALUES (
    p_log_id,
    p_log_action,
    p_log_description,
    p_log_timestamp,
    COALESCE(p_log_iso_date, pg_catalog.clock_timestamp())
  );
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_financial_record_with_log(
  text, numeric, numeric, numeric, text, text, text, text, text, text, text, text,
  text, text, text, text, timestamptz
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.upsert_financial_record_with_log(
  text, numeric, numeric, numeric, text, text, text, text, text, text, text, text,
  text, text, text, text, timestamptz
) TO service_role;

-- -----------------------------------------------------------------------------
-- 2. Atomic Financial Record Delete + `DELETED` Audit Log Insert RPC
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.delete_financial_record_with_log(
  p_record_id text,
  p_log_id text,
  p_log_action text,
  p_log_description text,
  p_log_timestamp text,
  p_log_iso_date timestamptz DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_deleted_count integer := 0;
BEGIN
  IF p_record_id IS NULL OR pg_catalog.btrim(p_record_id) = '' THEN
    RAISE EXCEPTION 'Transaction id is required for deletion.'
      USING ERRCODE = '22023';
  END IF;

  IF p_log_id IS NULL OR pg_catalog.btrim(p_log_id) = '' THEN
    RAISE EXCEPTION 'Audit log id is required for deletion.'
      USING ERRCODE = '22023';
  END IF;

  IF p_log_action IS DISTINCT FROM 'DELETED' THEN
    RAISE EXCEPTION 'Invalid audit log action for deletion: expected DELETED.'
      USING ERRCODE = '22023';
  END IF;

  IF p_log_description IS NULL OR pg_catalog.btrim(p_log_description) = '' THEN
    RAISE EXCEPTION 'Audit log description is required for deletion.'
      USING ERRCODE = '22023';
  END IF;

  IF p_log_timestamp IS NULL OR pg_catalog.btrim(p_log_timestamp) = '' THEN
    RAISE EXCEPTION 'Audit log timestamp is required for deletion.'
      USING ERRCODE = '22023';
  END IF;

  WITH deleted AS (
    DELETE FROM public.financial_records
    WHERE id = p_record_id
    RETURNING 1
  )
  SELECT pg_catalog.count(*)::integer INTO v_deleted_count FROM deleted;

  IF v_deleted_count > 0 THEN
    INSERT INTO public.financial_logs (
      id,
      action,
      description,
      timestamp,
      iso_date
    )
    VALUES (
      p_log_id,
      p_log_action,
      p_log_description,
      p_log_timestamp,
      COALESCE(p_log_iso_date, pg_catalog.clock_timestamp())
    );
  END IF;

  RETURN v_deleted_count > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_financial_record_with_log(
  text, text, text, text, text, timestamptz
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.delete_financial_record_with_log(
  text, text, text, text, text, timestamptz
) TO service_role;

-- -----------------------------------------------------------------------------
-- 3. Table-Level RLS Enforcement & Privilege Hardening
-- -----------------------------------------------------------------------------
ALTER TABLE public.financial_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.financial_records FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.financial_logs FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE public.financial_records TO service_role;
GRANT ALL ON TABLE public.financial_logs TO service_role;

COMMIT;
