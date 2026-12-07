import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { supabaseAdmin } from "./supabase";

const COOKIE_NAME = "dn_admin_token";
const TWO_FA_CHALLENGE_COOKIE_NAME = "dn_admin_2fa_challenge";
const MIN_JWT_SECRET_LENGTH = 32;
export const ADMIN_SESSION_DURATION_SECONDS = 60 * 60 * 24; // 24 hours (SEC-04)
export const ADMIN_2FA_CHALLENGE_DURATION_SECONDS = 60 * 5; // 5 minutes short-lived 2FA challenge
export const ADMIN_2FA_PENDING_ENROLLMENT_SECONDS = 60 * 15; // 15 minutes to scan QR & verify
export const MIN_ADMIN_PASSWORD_LENGTH = 10; // 10 characters minimum (SEC-08)
export const MAX_ADMIN_PASSWORD_BYTES = 72; // 72 UTF-8 bytes maximum for bcrypt (SEC-08)

// Rate-limiting policy constants (SEC-03)
export const LOGIN_MAX_ATTEMPTS = 5;
export const LOGIN_WINDOW_SECONDS = 15 * 60; // 15 minutes
export const LOGIN_LOCKOUT_SECONDS = 15 * 60; // 15 minutes

/**
 * Retrieve and validate the JWT signing key from the environment.
 * Returns null if JWT_SECRET is missing, empty, or shorter than 32 characters (fail-closed).
 */
function getJwtSecretKey(): Uint8Array | null {
  const secret = process.env.JWT_SECRET;
  if (typeof secret !== "string" || secret.trim().length < MIN_JWT_SECRET_LENGTH) {
    return null;
  }
  return new TextEncoder().encode(secret);
}

/**
 * Validate UTF-8 byte length of a password against bcrypt's 72-byte ceiling (SEC-08).
 */
export function getUtf8ByteLength(input: string): number {
  return new TextEncoder().encode(input).byteLength;
}

/**
 * Validate a candidate new password against SEC-08 rules:
 * - Must be a non-empty string
 * - At least 10 characters
 * - At most 72 UTF-8 bytes (prevents bcrypt truncation ambiguity)
 * - Never trims or modifies the password
 */
export function validateNewAdminPassword(password: string): {
  valid: boolean;
  error?: string;
} {
  if (typeof password !== "string" || password.length === 0) {
    return { valid: false, error: "New password is required." };
  }
  if (password.length < MIN_ADMIN_PASSWORD_LENGTH) {
    return {
      valid: false,
      error: `New password must be at least ${MIN_ADMIN_PASSWORD_LENGTH} characters long.`,
    };
  }
  const byteLen = getUtf8ByteLength(password);
  if (byteLen > MAX_ADMIN_PASSWORD_BYTES) {
    return {
      valid: false,
      error: `New password must not exceed ${MAX_ADMIN_PASSWORD_BYTES} UTF-8 bytes.`,
    };
  }
  return { valid: true };
}

/**
 * Build a deterministic credential/session version identifier from the `admin_auth` row (SEC-04).
 * Combines `session_version` (when present after migration) and `updated_at` epoch milliseconds.
 * Any change to `password_hash`, `updated_at`, or `session_version` produces a new version string,
 * immediately invalidating all previously issued JWTs.
 */
export function buildCredentialVersionFromRow(row: {
  updated_at?: string | null;
  session_version?: number | null;
}): string {
  const sv =
    typeof row.session_version === "number" && Number.isFinite(row.session_version)
      ? row.session_version
      : 1;
  const ts = row.updated_at ? new Date(row.updated_at).getTime() : 0;
  const safeTs = Number.isFinite(ts) && ts > 0 ? ts : 0;
  return `v${sv}_${safeTs}`;
}

/**
 * Fetch the current authoritative credential version directly from `public.admin_auth` (0ms cache delay).
 * Fails closed (returns null) if the database query fails or no valid admin record exists.
 */
export async function getCurrentAdminCredentialVersion(): Promise<string | null> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return null;
  }

  try {
    const { data, error } = await supabaseAdmin
      .from("admin_auth")
      .select("*")
      .eq("id", "primary")
      .maybeSingle();

    if (error || !data || typeof data.password_hash !== "string" || data.password_hash.trim().length === 0) {
      return null;
    }

    return buildCredentialVersionFromRow(data);
  } catch {
    return null;
  }
}

/**
 * Verify admin password against the Supabase `admin_auth` record.
 * - Fails closed on any database, network, or configuration error.
 * - Never trims or modifies `inputPassword` before comparison (SEC-08).
 * - Rejects inputs exceeding 72 UTF-8 bytes (SEC-08).
 * - Never falls back to a hardcoded password (SEC-07).
 * - Only allows initial bootstrap when `admin_auth` genuinely has no `primary` row
 *   AND `ADMIN_DEFAULT_PASSWORD` is explicitly configured (10..72 bytes),
 *   persisting a bcrypt hash via `.insert()` without overwriting any existing hash.
 */
export async function verifyAdminPassword(inputPassword: string): Promise<boolean> {
  if (typeof inputPassword !== "string" || inputPassword.length === 0) {
    return false;
  }

  // SEC-08: Reject passwords exceeding bcrypt's 72-byte limit
  if (getUtf8ByteLength(inputPassword) > MAX_ADMIN_PASSWORD_BYTES) {
    return false;
  }

  // Fail closed if service-role key is missing on the server
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error("Admin authentication failed: SUPABASE_SERVICE_ROLE_KEY is not configured.");
    return false;
  }

  try {
    const { data, error } = await supabaseAdmin
      .from("admin_auth")
      .select("*")
      .eq("id", "primary")
      .maybeSingle();

    // 1. Fail closed on any database, network, or permission error
    if (error) {
      console.error(
        "Database error while verifying admin password (failing closed):",
        error.code || error.message
      );
      return false;
    }

    // 2. Existing admin_auth record exists
    if (data !== null) {
      if (typeof data.password_hash !== "string" || data.password_hash.trim().length === 0) {
        console.error(
          "Admin authentication failed: existing admin_auth record has an empty or invalid password_hash (failing closed)."
        );
        return false;
      }
      return await bcrypt.compare(inputPassword, data.password_hash);
    }

    // 3. Genuinely absent record (data === null with error === null):
    //    Only allow one-time bootstrap if ADMIN_DEFAULT_PASSWORD is explicitly configured in env and meets SEC-08 rules.
    const bootstrapPassword = process.env.ADMIN_DEFAULT_PASSWORD;
    if (
      typeof bootstrapPassword !== "string" ||
      bootstrapPassword.length < MIN_ADMIN_PASSWORD_LENGTH ||
      getUtf8ByteLength(bootstrapPassword) > MAX_ADMIN_PASSWORD_BYTES
    ) {
      return false;
    }

    const bootstrapHash = await bcrypt.hash(bootstrapPassword, 10);
    const isBootstrapMatch = await bcrypt.compare(inputPassword, bootstrapHash);
    if (!isBootstrapMatch) {
      return false;
    }

    const { error: insertError } = await supabaseAdmin.from("admin_auth").insert({
      id: "primary",
      password_hash: bootstrapHash,
      updated_at: new Date().toISOString(),
    });
    if (insertError) {
      console.error(
        "Failed to persist bootstrapped admin password hash:",
        insertError.code || insertError.message
      );
      return false;
    }

    return true;
  } catch {
    console.error("Unexpected error verifying admin password (failing closed):");
    return false;
  }
}

/**
 * Update the admin password in Supabase (SEC-04 & SEC-08).
 * - Enforces 10-character minimum and 72 UTF-8 byte maximum server-side.
 * - Never trims or modifies passwords.
 * - Does not invalidate existing sessions unless the new password hash is successfully persisted.
 * - Returns the new credential version so the caller can issue a fresh 24h session cookie.
 */
export async function updateAdminPasswordInDB(
  currentPassword: string,
  newPassword: string
): Promise<{ success: boolean; error?: string; newCredentialVersion?: string }> {
  try {
    if (typeof currentPassword !== "string" || currentPassword.length === 0) {
      return { success: false, error: "Current password is required." };
    }

    const validation = validateNewAdminPassword(newPassword);
    if (!validation.valid) {
      return { success: false, error: validation.error };
    }

    const isValid = await verifyAdminPassword(currentPassword);
    if (!isValid) {
      return { success: false, error: "Current password is incorrect." };
    }

    const { data: existingRow, error: fetchErr } = await supabaseAdmin
      .from("admin_auth")
      .select("*")
      .eq("id", "primary")
      .maybeSingle();

    if (fetchErr) {
      return { success: false, error: "Failed to verify existing credential state." };
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    const newUpdatedAt = new Date().toISOString();
    const updatePayload: Record<string, any> = {
      id: "primary",
      password_hash: newHash,
      updated_at: newUpdatedAt,
    };

    if (existingRow && "session_version" in existingRow) {
      const currentVer =
        typeof existingRow.session_version === "number" ? existingRow.session_version : 1;
      updatePayload.session_version = currentVer + 1;
    }

    const { data: updatedRow, error: upsertErr } = await supabaseAdmin
      .from("admin_auth")
      .upsert(updatePayload)
      .select("*")
      .single();

    if (upsertErr || !updatedRow) {
      throw upsertErr || new Error("Failed to persist new password hash.");
    }

    const newCredentialVersion = buildCredentialVersionFromRow(updatedRow);
    return { success: true, newCredentialVersion };
  } catch {
    console.error("Error updating admin password:");
    return { success: false, error: "Failed to update password." };
  }
}

/**
 * Create a cryptographically signed HS256 JWT for the admin session (24 hours validity, SEC-04).
 * Includes the current credential version (`ver`) so password changes or version bumps
 * immediately invalidate all previously issued tokens.
 */
export async function createAdminToken(explicitCredentialVersion?: string): Promise<string> {
  const secretKey = getJwtSecretKey();
  if (!secretKey) {
    throw new Error("Server authentication configuration error: valid JWT_SECRET is required.");
  }

  const ver = explicitCredentialVersion || (await getCurrentAdminCredentialVersion());
  if (!ver) {
    throw new Error(
      "Server authentication error: unable to resolve current admin credential version."
    );
  }

  return await new SignJWT({ role: "admin", ver })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("24h")
    .sign(secretKey);
}

/**
 * Verify a JWT string using explicit HS256 algorithm restriction AND live database
 * credential-version verification (SEC-01 & SEC-04).
 * Fails closed (returns false) if:
 * - JWT_SECRET is missing or undersized
 * - Signature, expiration, or HS256 check fails
 * - Token lacks a `ver` claim
 * - Token's `ver` claim does not match the current `admin_auth` version in Supabase
 */
export async function verifyAdminToken(token: string): Promise<boolean> {
  try {
    if (!token || typeof token !== "string") {
      return false;
    }
    const secretKey = getJwtSecretKey();
    if (!secretKey) {
      return false;
    }
    const { payload } = await jwtVerify(token, secretKey, {
      algorithms: ["HS256"],
    });
    if (payload.role !== "admin" || typeof payload.ver !== "string" || payload.ver.length === 0) {
      return false;
    }

    const currentDbVersion = await getCurrentAdminCredentialVersion();
    if (!currentDbVersion) {
      return false;
    }

    return payload.ver === currentDbVersion;
  } catch {
    return false;
  }
}

/**
 * Check if the current request has an active, valid admin session whose credential version
 * matches the live database state.
 */
export async function isAuthenticatedAdmin(): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    if (!token) return false;
    return await verifyAdminToken(token);
  } catch {
    return false;
  }
}

/**
 * Set the secure httpOnly cookie (24-hour lifetime, SEC-04).
 */
export async function setAdminSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_SESSION_DURATION_SECONDS, // 24 hours
  });
}

/**
 * Clear the session cookie on logout.
 */
export async function clearAdminSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
  cookieStore.delete(TWO_FA_CHALLENGE_COOKIE_NAME);
}

/**
 * Revoke the active admin session version in Supabase on logout (`SEC-04` / `SEC-3.3-02`).
 * - Exclusively invokes the atomic PostgreSQL RPC `public.increment_admin_session_version()`
 *   defined in `supabase/migrations/20261126_step3_phase3_2_auth_security.sql`.
 * - Increments `session_version` and updates `updated_at = clock_timestamp()` on `public.admin_auth`,
 *   immediately invalidating all previously issued JWTs (whose `ver` claim is `v<session_version>_<updated_at_ms>`).
 * - Fails closed (`revoked: false, serviceError: true`) if `SUPABASE_SERVICE_ROLE_KEY` is missing
 *   or if `increment_admin_session_version` is missing (`PGRST202`) or errors.
 * - Never invents an alternative mechanism or silent fallback.
 */
export async function revokeCurrentAdminSessionVersionInDB(): Promise<{
  revoked: boolean;
  newSessionVersion?: number;
  serviceError?: boolean;
  errorCode?: string;
}> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error(
      "Admin session revocation failed: SUPABASE_SERVICE_ROLE_KEY is not configured (failing closed)."
    );
    return {
      revoked: false,
      serviceError: true,
      errorCode: "MISSING_SERVICE_ROLE_KEY",
    };
  }

  try {
    const { data, error } = await supabaseAdmin.rpc("increment_admin_session_version");

    if (error || typeof data !== "number" || !Number.isFinite(data)) {
      console.error(
        "Session-revocation RPC increment_admin_session_version failed or unavailable (failing closed):",
        error?.code || "invalid_response"
      );
      return {
        revoked: false,
        serviceError: true,
        errorCode: error?.code || "RPC_UNAVAILABLE",
      };
    }

    return {
      revoked: true,
      newSessionVersion: data,
    };
  } catch {
    return {
      revoked: false,
      serviceError: true,
      errorCode: "UNEXPECTED_RPC_ERROR",
    };
  }
}

// =============================================================================
// SEC-03: DATABASE-BACKED & ATOMICALLY SERIALIZED LOGIN RATE LIMITING
// =============================================================================

export interface RateLimitCheckResult {
  isLocked: boolean;
  remainingLockSeconds: number;
  failedCount: number;
  progressiveDelayMs: number;
  serviceError?: boolean;
}

export interface RateLimitFailureResult {
  isLocked: boolean;
  remainingLockSeconds: number;
  failedCount: number;
  attemptsRemaining: number;
  progressiveDelayMs: number;
  serviceError?: boolean;
}

export interface RateLimitReservationResult extends RateLimitFailureResult {
  attemptAllowed: boolean;
}

const CLIENT_KEY_HASH_HEX64_REGEX = /^[0-9a-f]{64}$/;

/**
 * Validate that a client_key_hash is a strict 64-character lowercase hexadecimal
 * HMAC-SHA256 digest matching the PostgreSQL constraint `^[0-9a-f]{64}$`.
 */
export function isValidClientKeyHash(clientKeyHash: string): boolean {
  return typeof clientKeyHash === "string" && CLIENT_KEY_HASH_HEX64_REGEX.test(clientKeyHash);
}

/**
 * Extract a trustworthy client IP from platform headers (SEC-03).
 * - Prioritizes platform-verified headers (`x-vercel-forwarded-for`, `cf-connecting-ip`, `x-real-ip`).
 * - When parsing a multi-hop forwarded header, selects the RIGHTMOST hop appended by the trusted
 *   edge proxy rather than the client-controllable leftmost `X-Forwarded-For` value.
 */
export function extractTrustedClientIp(hdrs: { get(name: string): string | null }): string {
  const vercelForwarded = hdrs.get("x-vercel-forwarded-for");
  if (vercelForwarded && vercelForwarded.trim().length > 0) {
    const parts = vercelForwarded
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length > 0) {
      return parts[parts.length - 1];
    }
  }

  const cfIp = hdrs.get("cf-connecting-ip");
  if (cfIp && cfIp.trim().length > 0) {
    return cfIp.trim();
  }

  const realIp = hdrs.get("x-real-ip");
  if (realIp && realIp.trim().length > 0) {
    return realIp.trim();
  }

  const forwardedFor = hdrs.get("x-forwarded-for");
  if (forwardedFor && forwardedFor.trim().length > 0) {
    const parts = forwardedFor
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length > 0) {
      // Take the rightmost proxy-appended IP so prepended spoofed client IPs are ignored
      return parts[parts.length - 1];
    }
  }

  return "local_loopback";
}

/**
 * Compute a pseudonymous HMAC-SHA256 hash of the client identifier so raw IP addresses
 * (personal data) are never persisted in the database (SEC-03 Requirement 9).
 */
export function hashClientRateLimitKey(rawClientIp: string): string {
  const secret = process.env.JWT_SECRET || "dn_rate_limit_salt";
  return crypto
    .createHmac("sha256", secret)
    .update(`dn_admin_login_rl:${rawClientIp || "local_loopback"}`)
    .digest("hex");
}

/**
 * Check rate-limit status for a hashed client key (SEC-03).
 * - Exclusively calls PostgreSQL RPC `check_admin_login_rate_limit` for multi-instance serverless persistence.
 * - Fails closed (`isLocked: true, serviceError: true`) if the required database RPC is unavailable,
 *   misconfigured, or returns any error (including PGRST202). Never falls back to instance-local memory.
 */
export async function checkAdminLoginRateLimit(
  clientKeyHash: string
): Promise<RateLimitCheckResult> {
  if (!isValidClientKeyHash(clientKeyHash)) {
    return {
      isLocked: true,
      remainingLockSeconds: LOGIN_LOCKOUT_SECONDS,
      failedCount: LOGIN_MAX_ATTEMPTS,
      progressiveDelayMs: 0,
      serviceError: true,
    };
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return {
      isLocked: true,
      remainingLockSeconds: LOGIN_LOCKOUT_SECONDS,
      failedCount: LOGIN_MAX_ATTEMPTS,
      progressiveDelayMs: 0,
      serviceError: true,
    };
  }

  try {
    const { data, error } = await supabaseAdmin.rpc("check_admin_login_rate_limit", {
      p_client_key_hash: clientKeyHash,
      p_window_seconds: LOGIN_WINDOW_SECONDS,
    });

    if (error || !Array.isArray(data) || data.length === 0) {
      console.error(
        "Rate-limit RPC check_admin_login_rate_limit failed or unavailable (failing closed):",
        error?.code || "empty_response"
      );
      return {
        isLocked: true,
        remainingLockSeconds: LOGIN_LOCKOUT_SECONDS,
        failedCount: LOGIN_MAX_ATTEMPTS,
        progressiveDelayMs: 0,
        serviceError: true,
      };
    }

    const row = data[0];
    return {
      isLocked: Boolean(row.is_locked),
      remainingLockSeconds: Number(row.remaining_lock_seconds) || 0,
      failedCount: Number(row.failed_count) || 0,
      progressiveDelayMs: Number(row.progressive_delay_ms) || 0,
    };
  } catch {
    return {
      isLocked: true,
      remainingLockSeconds: LOGIN_LOCKOUT_SECONDS,
      failedCount: LOGIN_MAX_ATTEMPTS,
      progressiveDelayMs: 0,
      serviceError: true,
    };
  }
}

/**
 * Atomically reserve a login attempt slot BEFORE password verification (SEC-03).
 * - Prevents concurrent requests from bypassing the 5-attempt threshold while bcrypt hashes run.
 * - Exclusively uses PostgreSQL RPC `reserve_admin_login_attempt` (`SELECT ... FOR UPDATE` + `INSERT ... ON CONFLICT DO UPDATE`).
 * - Fails closed (`attemptAllowed: false, isLocked: true, serviceError: true`) if the required database RPC
 *   is unavailable or returns any error (including PGRST202). Never falls back to instance-local memory.
 */
export async function reserveAdminLoginAttempt(
  clientKeyHash: string
): Promise<RateLimitReservationResult> {
  if (!isValidClientKeyHash(clientKeyHash)) {
    return {
      attemptAllowed: false,
      isLocked: true,
      remainingLockSeconds: LOGIN_LOCKOUT_SECONDS,
      failedCount: LOGIN_MAX_ATTEMPTS,
      attemptsRemaining: 0,
      progressiveDelayMs: 0,
      serviceError: true,
    };
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return {
      attemptAllowed: false,
      isLocked: true,
      remainingLockSeconds: LOGIN_LOCKOUT_SECONDS,
      failedCount: LOGIN_MAX_ATTEMPTS,
      attemptsRemaining: 0,
      progressiveDelayMs: 0,
      serviceError: true,
    };
  }

  try {
    const { data, error } = await supabaseAdmin.rpc("reserve_admin_login_attempt", {
      p_client_key_hash: clientKeyHash,
      p_max_attempts: LOGIN_MAX_ATTEMPTS,
      p_window_seconds: LOGIN_WINDOW_SECONDS,
      p_lockout_seconds: LOGIN_LOCKOUT_SECONDS,
    });

    if (error || !Array.isArray(data) || data.length === 0) {
      console.error(
        "Rate-limit RPC reserve_admin_login_attempt failed or unavailable (failing closed):",
        error?.code || "empty_response"
      );
      return {
        attemptAllowed: false,
        isLocked: true,
        remainingLockSeconds: LOGIN_LOCKOUT_SECONDS,
        failedCount: LOGIN_MAX_ATTEMPTS,
        attemptsRemaining: 0,
        progressiveDelayMs: 0,
        serviceError: true,
      };
    }

    const row = data[0];
    return {
      attemptAllowed: Boolean(row.attempt_allowed),
      isLocked: Boolean(row.is_locked),
      remainingLockSeconds: Number(row.remaining_lock_seconds) || 0,
      failedCount: Number(row.failed_count) || 0,
      attemptsRemaining: Number(row.attempts_remaining) || 0,
      progressiveDelayMs: Number(row.progressive_delay_ms) || 0,
    };
  } catch {
    return {
      attemptAllowed: false,
      isLocked: true,
      remainingLockSeconds: LOGIN_LOCKOUT_SECONDS,
      failedCount: LOGIN_MAX_ATTEMPTS,
      attemptsRemaining: 0,
      progressiveDelayMs: 0,
      serviceError: true,
    };
  }
}

/**
 * Atomically record a failed login attempt (SEC-03).
 * - Exclusively uses PostgreSQL RPC `record_admin_login_failure` (`INSERT ... ON CONFLICT DO UPDATE`).
 * - Fails closed (`isLocked: true, serviceError: true`) if the required database RPC is unavailable.
 */
export async function recordAdminLoginFailure(
  clientKeyHash: string
): Promise<RateLimitFailureResult> {
  if (!isValidClientKeyHash(clientKeyHash)) {
    return {
      isLocked: true,
      remainingLockSeconds: LOGIN_LOCKOUT_SECONDS,
      failedCount: LOGIN_MAX_ATTEMPTS,
      attemptsRemaining: 0,
      progressiveDelayMs: 0,
      serviceError: true,
    };
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return {
      isLocked: true,
      remainingLockSeconds: LOGIN_LOCKOUT_SECONDS,
      failedCount: LOGIN_MAX_ATTEMPTS,
      attemptsRemaining: 0,
      progressiveDelayMs: 0,
      serviceError: true,
    };
  }

  try {
    const { data, error } = await supabaseAdmin.rpc("record_admin_login_failure", {
      p_client_key_hash: clientKeyHash,
      p_max_attempts: LOGIN_MAX_ATTEMPTS,
      p_window_seconds: LOGIN_WINDOW_SECONDS,
      p_lockout_seconds: LOGIN_LOCKOUT_SECONDS,
    });

    if (error || !Array.isArray(data) || data.length === 0) {
      console.error(
        "Rate-limit RPC record_admin_login_failure failed or unavailable (failing closed):",
        error?.code || "empty_response"
      );
      return {
        isLocked: true,
        remainingLockSeconds: LOGIN_LOCKOUT_SECONDS,
        failedCount: LOGIN_MAX_ATTEMPTS,
        attemptsRemaining: 0,
        progressiveDelayMs: 0,
        serviceError: true,
      };
    }

    const row = data[0];
    return {
      isLocked: Boolean(row.is_locked),
      remainingLockSeconds: Number(row.remaining_lock_seconds) || 0,
      failedCount: Number(row.failed_count) || 0,
      attemptsRemaining: Number(row.attempts_remaining) || 0,
      progressiveDelayMs: Number(row.progressive_delay_ms) || 0,
    };
  } catch {
    return {
      isLocked: true,
      remainingLockSeconds: LOGIN_LOCKOUT_SECONDS,
      failedCount: LOGIN_MAX_ATTEMPTS,
      attemptsRemaining: 0,
      progressiveDelayMs: 0,
      serviceError: true,
    };
  }
}

/**
 * Reset failed login counter for a hashed client key after successful authentication (SEC-03).
 */
export async function resetAdminLoginRateLimit(clientKeyHash: string): Promise<void> {
  if (!isValidClientKeyHash(clientKeyHash) || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return;
  }

  try {
    const { error } = await supabaseAdmin.rpc("reset_admin_login_rate_limit", {
      p_client_key_hash: clientKeyHash,
    });
    if (error) {
      console.error("Rate-limit RPC reset_admin_login_rate_limit failed:", error.code);
    }
  } catch {}
}

/**
 * Trigger retention cleanup of expired rate-limit entries (> 24 hours old by default).
 * Separated from the login check hot path so global DELETE statements do not run on every login.
 */
export async function cleanupExpiredAdminLoginRateLimits(
  retentionSeconds = 86400
): Promise<number> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is required for rate-limit cleanup.");
  }

  const { data, error } = await supabaseAdmin.rpc(
    "cleanup_expired_admin_login_rate_limits",
    { p_retention_seconds: retentionSeconds }
  );
  if (error) {
    throw error;
  }
  return typeof data === "number" ? data : 0;
}

// =============================================================================
// STEP 3.4 TASK 2: GENUINE SERVER-SIDE TWO-FACTOR AUTHENTICATION (RFC 6238 TOTP)
// =============================================================================

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const TOTP_STEP_SECONDS = 30;
const TOTP_DIGITS = 6;
const TOTP_ENCRYPTION_AAD = "dn_admin_totp_secret_v1";

/**
 * Derive a dedicated 256-bit (32-byte) AES-256-GCM encryption key on the server.
 * - Explicitly requires `ADMIN_2FA_ENCRYPTION_KEY` (>= 32 chars); never falls back to `JWT_SECRET`.
 * - Preserves HKDF-SHA256 derivation (`design-nayan:totp-aes-256-gcm-v1`) for AES-256-GCM
 *   and recovery-code HMAC-SHA256 compatibility.
 * - Fails closed (returns null) if `ADMIN_2FA_ENCRYPTION_KEY` is missing or shorter than 32 characters.
 */
function getTotpEncryptionKey(): Buffer | null {
  const dedicatedSecret = process.env.ADMIN_2FA_ENCRYPTION_KEY;
  if (typeof dedicatedSecret !== "string" || dedicatedSecret.trim().length < MIN_JWT_SECRET_LENGTH) {
    return null;
  }

  const derived = crypto.hkdfSync(
    "sha256",
    Buffer.from(dedicatedSecret.trim(), "utf8"),
    Buffer.from("design-nayan-totp-salt-v1", "utf8"),
    Buffer.from("design-nayan:totp-aes-256-gcm-v1", "utf8"),
    32
  );
  return Buffer.from(derived);
}

/**
 * Safe boolean check confirming whether `ADMIN_2FA_ENCRYPTION_KEY` is configured and meets length rules.
 */
export function isAdmin2FAEncryptionKeyConfigured(): boolean {
  return getTotpEncryptionKey() !== null;
}

/**
 * Encode arbitrary bytes into RFC 4648 Base32 (without padding `=`).
 */
export function encodeBase32(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let output = "";

  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }

  return output;
}

/**
 * Decode an RFC 4648 Base32 string into a Buffer.
 * Returns null if the input is empty or contains invalid characters.
 */
export function decodeBase32(input: string): Buffer | null {
  if (typeof input !== "string") return null;
  const cleaned = input.toUpperCase().replace(/[\s=]/g, "");
  if (cleaned.length < 16 || cleaned.length > 128) return null;

  let bits = 0;
  let value = 0;
  const out: number[] = [];

  for (let i = 0; i < cleaned.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
    if (idx === -1) return null;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }

  return Buffer.from(out);
}

/**
 * Generate a cryptographically random 160-bit (20-byte / 32-char Base32) TOTP secret
 * on the server using Node CSPRNG (`crypto.randomBytes`). Never uses a hardcoded secret.
 */
export function generateServerTotpSecret(): string {
  return encodeBase32(crypto.randomBytes(20));
}

/**
 * Build a standard `otpauth://totp/...` provisioning URI for authenticator apps.
 */
export function buildTotpProvisioningUri(secretBase32: string, accountLabel = "admin@designnayan.com"): string {
  const issuer = "Design Nayan";
  const safeAccount = encodeURIComponent(accountLabel.trim() || "admin@designnayan.com");
  const safeIssuer = encodeURIComponent(issuer);
  return `otpauth://totp/${safeIssuer}:${safeAccount}?secret=${encodeURIComponent(
    secretBase32
  )}&issuer=${safeIssuer}&algorithm=SHA1&digits=${TOTP_DIGITS}&period=${TOTP_STEP_SECONDS}`;
}

/**
 * Encrypt a Base32 TOTP secret at rest using AES-256-GCM with a random 96-bit IV
 * and 128-bit authentication tag (`v1:<ivHex>:<tagHex>:<cipherHex>`).
 */
export function encryptTotpSecretAtRest(plainBase32Secret: string): string {
  const key = getTotpEncryptionKey();
  if (!key) {
    throw new Error(
      "Server configuration error: ADMIN_2FA_ENCRYPTION_KEY is missing or invalid (minimum 32 characters required)."
    );
  }
  const decoded = decodeBase32(plainBase32Secret);
  if (!decoded) {
    throw new Error("Invalid Base32 TOTP secret.");
  }

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv, { authTagLength: 16 });
  cipher.setAAD(Buffer.from(TOTP_ENCRYPTION_AAD, "utf8"));
  const encrypted = Buffer.concat([cipher.update(plainBase32Secret, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return `v1:${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

/**
 * Decrypt an AES-256-GCM encrypted TOTP secret stored in `public.admin_auth`.
 * Fails closed (returns null) if tampered, malformed, or key is missing.
 */
export function decryptTotpSecretFromStorage(encryptedPayload: string | null | undefined): string | null {
  if (!encryptedPayload || typeof encryptedPayload !== "string") return null;
  const key = getTotpEncryptionKey();
  if (!key) return null;

  const parts = encryptedPayload.split(":");
  if (parts.length !== 4 || parts[0] !== "v1") return null;

  const [, ivHex, tagHex, cipherHex] = parts;
  if (!/^[0-9a-f]{24}$/i.test(ivHex) || !/^[0-9a-f]{32}$/i.test(tagHex) || !/^[0-9a-f]+$/i.test(cipherHex)) {
    return null;
  }

  try {
    const iv = Buffer.from(ivHex, "hex");
    const tag = Buffer.from(tagHex, "hex");
    const ciphertext = Buffer.from(cipherHex, "hex");

    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv, { authTagLength: 16 });
    decipher.setAAD(Buffer.from(TOTP_ENCRYPTION_AAD, "utf8"));
    decipher.setAuthTag(tag);

    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
    return decodeBase32(decrypted) ? decrypted : null;
  } catch {
    return null;
  }
}

/**
 * Compute an RFC 6238 / RFC 4226 6-digit TOTP code for a specific 30-second time step.
 */
export function computeTotpCodeForStep(secretBase32: string, timeStep: number): string | null {
  const keyBytes = decodeBase32(secretBase32);
  if (!keyBytes || !Number.isInteger(timeStep) || timeStep < 0) return null;

  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(timeStep), 0);

  const hmac = crypto.createHmac("sha1", keyBytes).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binaryCode =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  const otp = binaryCode % 1_000_000;
  return String(otp).padStart(TOTP_DIGITS, "0");
}

/**
 * Verify a candidate 6-digit TOTP code against a Base32 secret using constant-time
 * comparison across a `[-1, 0, +1]` 30-second clock-drift tolerance window.
 * Returns `{ valid: true, matchedStep }` on match, or `{ valid: false }`.
 */
export function verifyTotpCodeWithStep(
  secretBase32: string,
  candidateCode: string,
  nowEpochMs = Date.now(),
  windowSteps = 1
): { valid: boolean; matchedStep?: number } {
  if (typeof candidateCode !== "string") return { valid: false };
  const clean = candidateCode.trim();
  if (!/^\d{6}$/.test(clean)) return { valid: false };

  const currentStep = Math.floor(nowEpochMs / 1000 / TOTP_STEP_SECONDS);
  const candidateBuf = Buffer.from(clean, "utf8");

  for (let delta = -windowSteps; delta <= windowSteps; delta++) {
    const step = currentStep + delta;
    const expected = computeTotpCodeForStep(secretBase32, step);
    if (!expected) continue;
    const expectedBuf = Buffer.from(expected, "utf8");
    if (
      expectedBuf.length === candidateBuf.length &&
      crypto.timingSafeEqual(expectedBuf, candidateBuf)
    ) {
      return { valid: true, matchedStep: step };
    }
  }

  return { valid: false };
}

/**
 * Generate 6 cryptographically random single-use emergency recovery codes (`XXXX-XXXX` alphanumeric).
 */
export function generateServerRecoveryCodes(count = 6): string[] {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // unambiguous uppercase alphanumeric
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    const bytes = crypto.randomBytes(8);
    let part1 = "";
    let part2 = "";
    for (let j = 0; j < 4; j++) {
      part1 += alphabet[bytes[j] % alphabet.length];
      part2 += alphabet[bytes[j + 4] % alphabet.length];
    }
    codes.push(`${part1}-${part2}`);
  }
  return codes;
}

/**
 * Normalize and compute a 64-character lowercase hexadecimal HMAC-SHA256 digest
 * of a recovery code so plaintext recovery codes are never stored in the database.
 */
export function hashAdminRecoveryCode(rawCode: string): string | null {
  if (typeof rawCode !== "string") return null;
  const normalized = rawCode.trim().toUpperCase().replace(/[\s-]/g, "");
  if (!/^[A-Z0-9]{8,16}$/.test(normalized)) return null;

  const key = getTotpEncryptionKey();
  if (!key) return null;

  return crypto
    .createHmac("sha256", key)
    .update(`dn_admin_recovery_code_v1:${normalized}`)
    .digest("hex");
}

/**
 * Create a short-lived (5-minute) restricted 2FA challenge token after password verification.
 * - Carries `role: "admin_2fa_challenge"` and `purpose: "totp_verify"` (NEVER `role: "admin"`),
 *   so `verifyAdminToken()` and `middleware.ts` strictly reject it as an admin session.
 * - Binds the challenge to both the current `admin_auth` credential version (`ver`) and the
 *   hashed client rate-limit key (`ckh`) so a challenge cannot be replayed after session revocation
 *   or across a different client IP.
 */
export async function createAdmin2FAChallengeToken(
  clientKeyHash: string,
  explicitCredentialVersion?: string
): Promise<string> {
  const secretKey = getJwtSecretKey();
  if (!secretKey) {
    throw new Error("Server authentication configuration error: valid JWT_SECRET is required.");
  }

  const ver = explicitCredentialVersion || (await getCurrentAdminCredentialVersion());
  if (!ver) {
    throw new Error("Server authentication error: unable to resolve current admin credential version.");
  }

  return await new SignJWT({
    role: "admin_2fa_challenge",
    purpose: "totp_verify",
    ver,
    ckh: clientKeyHash,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setJti(crypto.randomBytes(12).toString("hex"))
    .setExpirationTime(`${ADMIN_2FA_CHALLENGE_DURATION_SECONDS}s`)
    .sign(secretKey);
}

/**
 * Verify a short-lived 2FA challenge token against the live database credential version
 * and the caller's hashed client IP key.
 */
export async function verifyAdmin2FAChallengeToken(
  challengeToken: string,
  expectedClientKeyHash?: string
): Promise<{ valid: boolean; ver?: string }> {
  try {
    if (!challengeToken || typeof challengeToken !== "string") {
      return { valid: false };
    }
    const secretKey = getJwtSecretKey();
    if (!secretKey) {
      return { valid: false };
    }

    const { payload } = await jwtVerify(challengeToken, secretKey, {
      algorithms: ["HS256"],
    });

    if (
      payload.role !== "admin_2fa_challenge" ||
      payload.purpose !== "totp_verify" ||
      typeof payload.ver !== "string" ||
      payload.ver.length === 0
    ) {
      return { valid: false };
    }

    if (
      expectedClientKeyHash &&
      typeof payload.ckh === "string" &&
      payload.ckh !== expectedClientKeyHash
    ) {
      return { valid: false };
    }

    const currentDbVersion = await getCurrentAdminCredentialVersion();
    if (!currentDbVersion || payload.ver !== currentDbVersion) {
      return { valid: false };
    }

    return { valid: true, ver: currentDbVersion };
  } catch {
    return { valid: false };
  }
}

export async function setAdmin2FAChallengeCookie(challengeToken: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(TWO_FA_CHALLENGE_COOKIE_NAME, challengeToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_2FA_CHALLENGE_DURATION_SECONDS,
  });
}

export async function getAdmin2FAChallengeCookie(): Promise<string | null> {
  try {
    const cookieStore = await cookies();
    return cookieStore.get(TWO_FA_CHALLENGE_COOKIE_NAME)?.value ?? null;
  } catch {
    return null;
  }
}

export async function clearAdmin2FAChallengeCookie(): Promise<void> {
  try {
    const cookieStore = await cookies();
    cookieStore.delete(TWO_FA_CHALLENGE_COOKIE_NAME);
  } catch {}
}

export interface Admin2FAStatusInfo {
  enabled: boolean;
  recoveryCodesRemaining: number;
  schemaReady: boolean;
}

/**
 * Inspect the current 2FA status from `public.admin_auth` without ever returning
 * the TOTP secret or recovery code hashes.
 */
export async function getAdmin2FAStatusFromDB(): Promise<Admin2FAStatusInfo | null> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return null;
  }

  try {
    const { data, error } = await supabaseAdmin
      .from("admin_auth")
      .select("*")
      .eq("id", "primary")
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    const schemaReady = "totp_enabled" in data && "totp_secret_encrypted" in data;
    const enabled = Boolean(
      schemaReady &&
        data.totp_enabled === true &&
        typeof data.totp_secret_encrypted === "string" &&
        data.totp_secret_encrypted.length > 0
    );
    const hashes = Array.isArray(data.totp_recovery_code_hashes)
      ? data.totp_recovery_code_hashes
      : [];

    return {
      enabled,
      recoveryCodesRemaining: hashes.length,
      schemaReady,
    };
  } catch {
    return null;
  }
}

/**
 * Begin server-side 2FA enrollment for an authenticated admin.
 * - Generates a fresh 160-bit Base32 TOTP secret on the server.
 * - Encrypts and stores it in `totp_pending_secret_encrypted` (with a 15-minute expiry).
 * - Does NOT enable 2FA until `confirmAdmin2FAEnrollmentInDB()` verifies a valid 6-digit TOTP code.
 */
export async function beginAdmin2FAEnrollmentInDB(accountLabel = "admin@designnayan.com"): Promise<{
  success: boolean;
  manualSecret?: string;
  otpauthUri?: string;
  error?: string;
}> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return { success: false, error: "Server configuration error: SUPABASE_SERVICE_ROLE_KEY is missing." };
  }
  if (!isAdmin2FAEncryptionKeyConfigured()) {
    return {
      success: false,
      error: "Server configuration error: ADMIN_2FA_ENCRYPTION_KEY is missing or invalid (minimum 32 characters required).",
    };
  }

  try {
    const { data: row, error: fetchErr } = await supabaseAdmin
      .from("admin_auth")
      .select("*")
      .eq("id", "primary")
      .maybeSingle();

    if (fetchErr || !row) {
      return { success: false, error: "Unable to load admin authentication record." };
    }

    if (!("totp_pending_secret_encrypted" in row) || !("totp_enabled" in row)) {
      return {
        success: false,
        error: "Database 2FA schema migration (20261127_step3_4_admin_2fa_security.sql) has not been applied yet.",
      };
    }

    const secretBase32 = generateServerTotpSecret();
    const encryptedPending = encryptTotpSecretAtRest(secretBase32);
    const expiresAt = new Date(Date.now() + ADMIN_2FA_PENDING_ENROLLMENT_SECONDS * 1000).toISOString();

    const { error: updateErr } = await supabaseAdmin
      .from("admin_auth")
      .update({
        totp_pending_secret_encrypted: encryptedPending,
        totp_pending_expires_at: expiresAt,
      })
      .eq("id", "primary");

    if (updateErr) {
      return { success: false, error: "Failed to persist pending 2FA enrollment secret." };
    }

    return {
      success: true,
      manualSecret: secretBase32,
      otpauthUri: buildTotpProvisioningUri(secretBase32, accountLabel),
    };
  } catch {
    return { success: false, error: "Failed to initialize 2FA enrollment." };
  }
}

/**
 * Confirm and activate 2FA enrollment after verifying a 6-digit TOTP code against
 * the server-stored `totp_pending_secret_encrypted`.
 * - Generates 6 single-use recovery codes, stores ONLY their HMAC-SHA256 hashes in DB,
 *   rotates the admin session version (`session_version + 1`), and returns the plaintext
 *   recovery codes ONCE to the authenticated admin.
 */
export async function confirmAdmin2FAEnrollmentInDB(totpCode: string): Promise<{
  success: boolean;
  recoveryCodes?: string[];
  newCredentialVersion?: string;
  error?: string;
}> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return { success: false, error: "Server configuration error: SUPABASE_SERVICE_ROLE_KEY is missing." };
  }

  const cleanCode = typeof totpCode === "string" ? totpCode.trim() : "";
  if (!/^\d{6}$/.test(cleanCode)) {
    return { success: false, error: "Please enter a valid 6-digit authenticator code." };
  }

  try {
    const { data: row, error: fetchErr } = await supabaseAdmin
      .from("admin_auth")
      .select("*")
      .eq("id", "primary")
      .maybeSingle();

    if (fetchErr || !row) {
      return { success: false, error: "Unable to load admin authentication record." };
    }

    if (!("totp_pending_secret_encrypted" in row)) {
      return {
        success: false,
        error: "Database 2FA schema migration (20261127_step3_4_admin_2fa_security.sql) has not been applied yet.",
      };
    }

    if (!row.totp_pending_secret_encrypted) {
      return { success: false, error: "No pending 2FA enrollment found. Please click Enable 2FA first." };
    }

    if (row.totp_pending_expires_at && new Date(row.totp_pending_expires_at).getTime() < Date.now()) {
      return { success: false, error: "2FA setup session expired. Please generate a new QR code." };
    }

    const pendingSecret = decryptTotpSecretFromStorage(row.totp_pending_secret_encrypted);
    if (!pendingSecret) {
      return { success: false, error: "Unable to decrypt pending 2FA secret. Please restart setup." };
    }

    const verification = verifyTotpCodeWithStep(pendingSecret, cleanCode);
    if (!verification.valid || verification.matchedStep === undefined) {
      return { success: false, error: "Invalid 6-digit verification code. Please check your authenticator app." };
    }

    const plainRecoveryCodes = generateServerRecoveryCodes(6);
    const recoveryHashes = plainRecoveryCodes
      .map((c) => hashAdminRecoveryCode(c))
      .filter((h): h is string => Boolean(h));

    if (recoveryHashes.length !== plainRecoveryCodes.length) {
      return { success: false, error: "Failed to hash recovery codes." };
    }

    const nextSessionVersion =
      typeof row.session_version === "number" && Number.isFinite(row.session_version)
        ? row.session_version + 1
        : 2;

    const updatePatch: Record<string, any> = {
      totp_enabled: true,
      totp_secret_encrypted: row.totp_pending_secret_encrypted,
      totp_pending_secret_encrypted: null,
      totp_pending_expires_at: null,
      totp_recovery_code_hashes: recoveryHashes,
      totp_last_verified_step: verification.matchedStep,
      updated_at: new Date().toISOString(),
    };
    if ("session_version" in row) {
      updatePatch.session_version = nextSessionVersion;
    }

    const { data: updatedRow, error: updateErr } = await supabaseAdmin
      .from("admin_auth")
      .update(updatePatch)
      .eq("id", "primary")
      .select("*")
      .single();

    if (updateErr || !updatedRow) {
      return { success: false, error: "Failed to activate 2FA in database." };
    }

    return {
      success: true,
      recoveryCodes: plainRecoveryCodes,
      newCredentialVersion: buildCredentialVersionFromRow(updatedRow),
    };
  } catch {
    return { success: false, error: "Unexpected error activating Two-Factor Authentication." };
  }
}

/**
 * Verify either a 6-digit TOTP code or a single-use recovery code against `public.admin_auth`.
 * - Enforces atomic TOTP time-step replay prevention via `consume_admin_totp_step`.
 * - Enforces atomic single-use recovery code consumption via `consume_admin_recovery_code_hash`.
 * - Fails closed if the required RPCs or encrypted secret are unavailable.
 */
export async function verifyAdmin2FACodeInDB(codeInput: string): Promise<{
  valid: boolean;
  usedRecoveryCode?: boolean;
  remainingRecoveryCodes?: number;
  error?: string;
}> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return { valid: false, error: "Authentication service unavailable." };
  }

  const raw = typeof codeInput === "string" ? codeInput.trim() : "";
  if (!raw) {
    return { valid: false, error: "Verification code is required." };
  }

  try {
    const { data: row, error: fetchErr } = await supabaseAdmin
      .from("admin_auth")
      .select("*")
      .eq("id", "primary")
      .maybeSingle();

    if (fetchErr || !row || !row.totp_enabled || !row.totp_secret_encrypted) {
      return { valid: false, error: "Two-Factor Authentication is not properly configured." };
    }

    // 1. If input is a 6-digit numeric code, verify as RFC 6238 TOTP
    if (/^\d{6}$/.test(raw)) {
      const secretBase32 = decryptTotpSecretFromStorage(row.totp_secret_encrypted);
      if (!secretBase32) {
        return { valid: false, error: "Unable to verify authenticator secret." };
      }

      const totpRes = verifyTotpCodeWithStep(secretBase32, raw);
      if (!totpRes.valid || totpRes.matchedStep === undefined) {
        return { valid: false, error: "Invalid 6-digit authenticator code." };
      }

      // Atomically consume the matched 30s time-step via PostgreSQL RPC so the same code cannot be replayed
      const { data: stepConsumed, error: stepErr } = await supabaseAdmin.rpc(
        "consume_admin_totp_step",
        { p_time_step: totpRes.matchedStep }
      );

      if (stepErr || stepConsumed !== true) {
        return {
          valid: false,
          error:
            stepConsumed === false
              ? "This authenticator code was already used. Please wait for the next 6-digit code."
              : "Two-Factor verification service is temporarily unavailable.",
        };
      }

      return { valid: true, usedRecoveryCode: false };
    }

    // 2. Otherwise verify as a single-use emergency recovery code (`XXXX-XXXX`)
    const codeHash = hashAdminRecoveryCode(raw);
    if (!codeHash) {
      return { valid: false, error: "Invalid authenticator or recovery code format." };
    }

    const { data: consumeData, error: consumeErr } = await supabaseAdmin.rpc(
      "consume_admin_recovery_code_hash",
      { p_code_hash: codeHash }
    );

    if (consumeErr || !consumeData) {
      return { valid: false, error: "Two-Factor recovery verification service is unavailable." };
    }

    const consumeRow = Array.isArray(consumeData) ? consumeData[0] : consumeData;
    if (!consumeRow || consumeRow.consumed !== true) {
      return { valid: false, error: "Invalid or already used recovery code." };
    }

    return {
      valid: true,
      usedRecoveryCode: true,
      remainingRecoveryCodes: Number(consumeRow.remaining_codes ?? 0),
    };
  } catch {
    return { valid: false, error: "Unexpected error verifying Two-Factor code." };
  }
}

/**
 * Regenerate single-use recovery codes for an authenticated admin with 2FA enabled.
 * Requires a valid current 6-digit TOTP code to prevent unauthorized recovery code replacement.
 * Returns `newCredentialVersion` so the caller rotates the active session cookie and avoids
 * self-invalidating the authenticated administrator's session.
 */
export async function regenerateAdmin2FARecoveryCodesInDB(totpCode: string): Promise<{
  success: boolean;
  recoveryCodes?: string[];
  newCredentialVersion?: string;
  error?: string;
}> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return { success: false, error: "Server configuration error: SUPABASE_SERVICE_ROLE_KEY is missing." };
  }
  if (!isAdmin2FAEncryptionKeyConfigured()) {
    return {
      success: false,
      error: "Server configuration error: ADMIN_2FA_ENCRYPTION_KEY is missing or invalid.",
    };
  }

  const cleanCode = typeof totpCode === "string" ? totpCode.trim() : "";
  if (!/^\d{6}$/.test(cleanCode)) {
    return {
      success: false,
      error: "Please enter a valid 6-digit authenticator code to regenerate recovery codes.",
    };
  }

  const verifyRes = await verifyAdmin2FACodeInDB(cleanCode);
  if (!verifyRes.valid) {
    return { success: false, error: verifyRes.error || "Invalid 6-digit authenticator code." };
  }

  const plainCodes = generateServerRecoveryCodes(6);
  const hashes = plainCodes
    .map((c) => hashAdminRecoveryCode(c))
    .filter((h): h is string => Boolean(h));

  if (hashes.length !== plainCodes.length) {
    return { success: false, error: "Failed to generate recovery code hashes." };
  }

  try {
    const { data: existingRow, error: fetchErr } = await supabaseAdmin
      .from("admin_auth")
      .select("*")
      .eq("id", "primary")
      .maybeSingle();

    if (fetchErr || !existingRow) {
      return { success: false, error: "Failed to load admin record." };
    }

    const updatePatch: Record<string, any> = {
      totp_recovery_code_hashes: hashes,
      updated_at: new Date().toISOString(),
    };
    if ("session_version" in existingRow) {
      const currentVer =
        typeof existingRow.session_version === "number" && Number.isFinite(existingRow.session_version)
          ? existingRow.session_version
          : 1;
      updatePatch.session_version = currentVer + 1;
    }

    const { data: updatedRow, error } = await supabaseAdmin
      .from("admin_auth")
      .update(updatePatch)
      .eq("id", "primary")
      .select("*")
      .single();

    if (error || !updatedRow) {
      return { success: false, error: "Failed to persist new recovery codes." };
    }

    return {
      success: true,
      recoveryCodes: plainCodes,
      newCredentialVersion: buildCredentialVersionFromRow(updatedRow),
    };
  } catch {
    return { success: false, error: "Unexpected error regenerating recovery codes." };
  }
}

/**
 * Disable 2FA in `public.admin_auth`.
 * Requires BOTH the current master password AND a valid 6-digit TOTP or recovery code,
 * rotates `session_version`, and clears all stored TOTP secrets and recovery code hashes.
 */
export async function disableAdmin2FAInDB(
  currentPassword: string,
  totpOrRecoveryCode: string
): Promise<{
  success: boolean;
  newCredentialVersion?: string;
  error?: string;
}> {
  if (typeof currentPassword !== "string" || currentPassword.length === 0) {
    return { success: false, error: "Current master password is required to disable 2FA." };
  }

  const passwordValid = await verifyAdminPassword(currentPassword);
  if (!passwordValid) {
    return { success: false, error: "Current master password is incorrect." };
  }

  const codeVerification = await verifyAdmin2FACodeInDB(totpOrRecoveryCode);
  if (!codeVerification.valid) {
    return {
      success: false,
      error: codeVerification.error || "Invalid 2FA code or recovery code.",
    };
  }

  try {
    const { data: existingRow, error: fetchErr } = await supabaseAdmin
      .from("admin_auth")
      .select("*")
      .eq("id", "primary")
      .maybeSingle();

    if (fetchErr || !existingRow) {
      return { success: false, error: "Failed to load admin record." };
    }

    const updatePatch: Record<string, any> = {
      totp_enabled: false,
      totp_secret_encrypted: null,
      totp_pending_secret_encrypted: null,
      totp_pending_expires_at: null,
      totp_recovery_code_hashes: [],
      totp_last_verified_step: null,
      updated_at: new Date().toISOString(),
    };

    if ("session_version" in existingRow) {
      const currentVer =
        typeof existingRow.session_version === "number" ? existingRow.session_version : 1;
      updatePatch.session_version = currentVer + 1;
    }

    const { data: updatedRow, error: updateErr } = await supabaseAdmin
      .from("admin_auth")
      .update(updatePatch)
      .eq("id", "primary")
      .select("*")
      .single();

    if (updateErr || !updatedRow) {
      return { success: false, error: "Failed to disable 2FA in database." };
    }

    return {
      success: true,
      newCredentialVersion: buildCredentialVersionFromRow(updatedRow),
    };
  } catch {
    return { success: false, error: "Unexpected error disabling Two-Factor Authentication." };
  }
}
