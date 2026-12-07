"use server";

import {
  verifyAdminPassword,
  updateAdminPasswordInDB,
  createAdminToken,
  setAdminSessionCookie,
  clearAdminSessionCookie,
  revokeCurrentAdminSessionVersionInDB,
  isAuthenticatedAdmin,
  extractTrustedClientIp,
  hashClientRateLimitKey,
  reserveAdminLoginAttempt,
  resetAdminLoginRateLimit,
  getUtf8ByteLength,
  MAX_ADMIN_PASSWORD_BYTES,
  getAdmin2FAStatusFromDB,
  createAdmin2FAChallengeToken,
  verifyAdmin2FAChallengeToken,
  setAdmin2FAChallengeCookie,
  getAdmin2FAChallengeCookie,
  clearAdmin2FAChallengeCookie,
  beginAdmin2FAEnrollmentInDB,
  confirmAdmin2FAEnrollmentInDB,
  verifyAdmin2FACodeInDB,
  regenerateAdmin2FARecoveryCodesInDB,
  disableAdmin2FAInDB,
} from "@/lib/server-auth";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";

function sleep(ms: number): Promise<void> {
  if (!ms || ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function loginAdminAction(password: string): Promise<{
  success: boolean;
  requires2FA?: boolean;
  error?: string;
}> {
  // SEC-08: Never trim or modify password; validate presence and 72-byte ceiling
  if (typeof password !== "string" || password.length === 0) {
    return { success: false, error: "Password is required." };
  }

  let clientIp = "local_loopback";
  try {
    const hdrs = await headers();
    clientIp = extractTrustedClientIp(hdrs);
  } catch {}

  const clientKeyHash = hashClientRateLimitKey(clientIp);

  // SEC-03: Atomically reserve an attempt slot BEFORE running bcrypt password verification
  // so concurrent requests cannot bypass the 5-attempt threshold while bcrypt executes.
  const reservation = await reserveAdminLoginAttempt(clientKeyHash);
  if (reservation.serviceError) {
    return {
      success: false,
      error: "Authentication service is temporarily unavailable. Please try again shortly.",
    };
  }

  if (!reservation.attemptAllowed) {
    const remainingMins = Math.max(1, Math.ceil(reservation.remainingLockSeconds / 60));
    return {
      success: false,
      error: `Too many failed attempts. Gateway locked for ${remainingMins} minute(s).`,
    };
  }

  // SEC-03: Progressive backoff delay on repeated attempts prior to lockout
  if (reservation.progressiveDelayMs > 0) {
    await sleep(Math.min(reservation.progressiveDelayMs, 4000));
  }

  // SEC-08: Reject passwords exceeding 72 UTF-8 bytes before bcrypt comparison
  const isWithinByteLimit = getUtf8ByteLength(password) <= MAX_ADMIN_PASSWORD_BYTES;
  const isValid = isWithinByteLimit ? await verifyAdminPassword(password) : false;

  if (!isValid) {
    if (reservation.isLocked) {
      return {
        success: false,
        error: "Maximum attempts exceeded. Gateway locked for 15 minutes.",
      };
    }

    return {
      success: false,
      error: `Incorrect password. (${reservation.attemptsRemaining} attempt(s) remaining)`,
    };
  }

  // Check if server-side 2FA is enabled in `public.admin_auth`
  const twoFaStatus = await getAdmin2FAStatusFromDB();
  if (!twoFaStatus) {
    return {
      success: false,
      error: "Authentication service is temporarily unavailable. Please try again shortly.",
    };
  }

  // Successful password verification resets the password attempt counter
  await resetAdminLoginRateLimit(clientKeyHash);

  if (twoFaStatus.enabled) {
    // SEC-02 / Step 3.4 Task 2B: Do NOT issue the full admin JWT or `dn_admin_token` cookie before TOTP verification.
    // Issue only a short-lived (5-minute) restricted 2FA challenge cookie (`role: "admin_2fa_challenge"`).
    try {
      const challengeToken = await createAdmin2FAChallengeToken(clientKeyHash);
      await setAdmin2FAChallengeCookie(challengeToken);
      return {
        success: true,
        requires2FA: true,
      };
    } catch {
      return {
        success: false,
        error: "Failed to initialize Two-Factor Authentication challenge.",
      };
    }
  }

  try {
    await clearAdmin2FAChallengeCookie();
    const token = await createAdminToken();
    await setAdminSessionCookie(token);
    return { success: true, requires2FA: false };
  } catch {
    console.error("Admin session token generation failed (failing closed).");
    return {
      success: false,
      error: "Server authentication configuration error. Please contact the administrator.",
    };
  }
}

export async function verifyLogin2FAAction(totpOrRecoveryCode: string): Promise<{
  success: boolean;
  usedRecoveryCode?: boolean;
  remainingRecoveryCodes?: number;
  error?: string;
}> {
  if (typeof totpOrRecoveryCode !== "string" || totpOrRecoveryCode.trim().length === 0) {
    return {
      success: false,
      error: "Please enter your 6-digit authenticator code or emergency recovery code.",
    };
  }

  let clientIp = "local_loopback";
  try {
    const hdrs = await headers();
    clientIp = extractTrustedClientIp(hdrs);
  } catch {}

  const clientKeyHash = hashClientRateLimitKey(clientIp);
  const challengeToken = await getAdmin2FAChallengeCookie();
  if (!challengeToken) {
    return {
      success: false,
      error: "Your 2FA verification challenge has expired. Please enter your master password again.",
    };
  }

  // Verify the short-lived challenge token before checking rate limits or TOTP codes
  const challengeCheck = await verifyAdmin2FAChallengeToken(challengeToken, clientKeyHash);
  if (!challengeCheck.valid) {
    await clearAdmin2FAChallengeCookie();
    return {
      success: false,
      error: "Invalid or expired 2FA challenge. Please sign in with your password again.",
    };
  }

  // Enforce atomic database rate-limiting on 2FA verification attempts (max 5 attempts)
  const reservation = await reserveAdminLoginAttempt(clientKeyHash);
  if (reservation.serviceError) {
    return {
      success: false,
      error: "Two-Factor verification service is temporarily unavailable. Please try again shortly.",
    };
  }

  if (!reservation.attemptAllowed) {
    await clearAdmin2FAChallengeCookie();
    const remainingMins = Math.max(1, Math.ceil(reservation.remainingLockSeconds / 60));
    return {
      success: false,
      error: `Too many failed 2FA attempts. Gateway locked for ${remainingMins} minute(s).`,
    };
  }

  if (reservation.progressiveDelayMs > 0) {
    await sleep(Math.min(reservation.progressiveDelayMs, 4000));
  }

  const verifyRes = await verifyAdmin2FACodeInDB(totpOrRecoveryCode);
  if (!verifyRes.valid) {
    if (reservation.isLocked) {
      await clearAdmin2FAChallengeCookie();
      return {
        success: false,
        error: "Maximum 2FA attempts exceeded. Gateway locked for 15 minutes.",
      };
    }

    return {
      success: false,
      error: `${verifyRes.error || "Invalid verification code."} (${reservation.attemptsRemaining} attempt(s) remaining)`,
    };
  }

  // Successful 2FA verification: clear challenge cookie, reset rate limit, and issue full admin session cookie
  await clearAdmin2FAChallengeCookie();
  await resetAdminLoginRateLimit(clientKeyHash);

  try {
    const fullToken = await createAdminToken();
    await setAdminSessionCookie(fullToken);
    return {
      success: true,
      usedRecoveryCode: verifyRes.usedRecoveryCode,
      remainingRecoveryCodes: verifyRes.remainingRecoveryCodes,
    };
  } catch {
    return {
      success: false,
      error: "Failed to issue authenticated admin session after 2FA verification.",
    };
  }
}

export async function logoutAdminAction(): Promise<{
  success: boolean;
  revoked: boolean;
  error?: string;
}> {
  const isAuth = await isAuthenticatedAdmin();

  // Always clear the caller's cookie so the browser never retains the token
  if (!isAuth) {
    await clearAdminSessionCookie();
    return {
      success: false,
      revoked: false,
      error: "No active authenticated admin session.",
    };
  }

  const revocation = await revokeCurrentAdminSessionVersionInDB();
  await clearAdminSessionCookie();

  try {
    revalidatePath("/admin", "layout");
    revalidatePath("/admin");
    revalidatePath("/admin/transactions");
    revalidatePath("/admin/history");
  } catch {}

  if (!revocation.revoked) {
    return {
      success: false,
      revoked: false,
      error:
        "Session cookie cleared, but server-side session revocation RPC (increment_admin_session_version) is unavailable.",
    };
  }

  return {
    success: true,
    revoked: true,
  };
}

export async function changePasswordAction(
  currentPassword: string,
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  const isAuth = await isAuthenticatedAdmin();
  if (!isAuth) {
    return { success: false, error: "Unauthorized. Please log in again." };
  }

  const updateRes = await updateAdminPasswordInDB(currentPassword, newPassword);
  if (!updateRes.success) {
    // SEC-04: Do not invalidate existing sessions when a password change fails
    return { success: false, error: updateRes.error };
  }

  // SEC-04: Only after the new password hash and updated version are persisted,
  // rotate the current admin's session cookie to a fresh 24-hour JWT carrying the new version.
  // All previously issued tokens (with the older version) are now immediately invalid.
  try {
    const freshToken = await createAdminToken(updateRes.newCredentialVersion);
    await setAdminSessionCookie(freshToken);
  } catch {
    console.error("Failed to issue rotated session token after password update.");
  }

  return { success: true };
}

export async function checkSessionAction(): Promise<{ authenticated: boolean }> {
  const authenticated = await isAuthenticatedAdmin();
  return { authenticated };
}

export async function getAdmin2FAStatusAction(): Promise<{
  ok: boolean;
  enabled: boolean;
  recoveryCodesRemaining: number;
  schemaReady: boolean;
  error?: string;
}> {
  const isAuth = await isAuthenticatedAdmin();
  if (!isAuth) {
    return {
      ok: false,
      enabled: false,
      recoveryCodesRemaining: 0,
      schemaReady: false,
      error: "Unauthorized. Please sign in again.",
    };
  }

  const status = await getAdmin2FAStatusFromDB();
  if (!status) {
    return {
      ok: false,
      enabled: false,
      recoveryCodesRemaining: 0,
      schemaReady: false,
      error: "Unable to read Two-Factor Authentication status from database.",
    };
  }

  return {
    ok: true,
    enabled: status.enabled,
    recoveryCodesRemaining: status.recoveryCodesRemaining,
    schemaReady: status.schemaReady,
  };
}

export async function beginAdmin2FAEnrollmentAction(accountLabel?: string): Promise<{
  success: boolean;
  manualSecret?: string;
  otpauthUri?: string;
  error?: string;
}> {
  const isAuth = await isAuthenticatedAdmin();
  if (!isAuth) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  return await beginAdmin2FAEnrollmentInDB(accountLabel || "admin@designnayan.com");
}

export async function confirmAdmin2FAEnrollmentAction(totpCode: string): Promise<{
  success: boolean;
  recoveryCodes?: string[];
  error?: string;
}> {
  const isAuth = await isAuthenticatedAdmin();
  if (!isAuth) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  const res = await confirmAdmin2FAEnrollmentInDB(totpCode);
  if (!res.success) {
    return { success: false, error: res.error };
  }

  if (res.newCredentialVersion) {
    try {
      const freshToken = await createAdminToken(res.newCredentialVersion);
      await setAdminSessionCookie(freshToken);
    } catch {}
  }

  return {
    success: true,
    recoveryCodes: res.recoveryCodes,
  };
}

export async function regenerateAdmin2FARecoveryCodesAction(totpCode: string): Promise<{
  success: boolean;
  recoveryCodes?: string[];
  error?: string;
}> {
  const isAuth = await isAuthenticatedAdmin();
  if (!isAuth) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  const res = await regenerateAdmin2FARecoveryCodesInDB(totpCode);
  if (!res.success) {
    return { success: false, error: res.error };
  }

  if (res.newCredentialVersion) {
    try {
      const freshToken = await createAdminToken(res.newCredentialVersion);
      await setAdminSessionCookie(freshToken);
    } catch {
      console.error("Failed to issue rotated session token after recovery-code regeneration.");
    }
  }

  return {
    success: true,
    recoveryCodes: res.recoveryCodes,
  };
}

export async function disableAdmin2FAAction(
  currentPassword: string,
  totpOrRecoveryCode: string
): Promise<{
  success: boolean;
  error?: string;
}> {
  const isAuth = await isAuthenticatedAdmin();
  if (!isAuth) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  const res = await disableAdmin2FAInDB(currentPassword, totpOrRecoveryCode);
  if (!res.success) {
    return { success: false, error: res.error };
  }

  if (res.newCredentialVersion) {
    try {
      const freshToken = await createAdminToken(res.newCredentialVersion);
      await setAdminSessionCookie(freshToken);
    } catch {}
  }

  return { success: true };
}
