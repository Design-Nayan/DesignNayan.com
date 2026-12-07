import React from "react";
import { notFound } from "next/navigation";
import { isAuthenticatedAdmin } from "@/lib/server-auth";

// SEC-06: Force dynamic rendering and disable shared/static caching for all /admin routes
export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * Server-side authorization & session-version gate for /admin, /admin/transactions, and /admin/history (SEC-04 & SEC-06).
 * - Keeps Edge Middleware free of Node/DB dependencies while verifying the JWT's `ver` claim
 *   against the live Supabase `admin_auth` record on every admin page request (0ms revocation delay).
 * - If a token's credential version has been invalidated (e.g., after a password change),
 *   immediately returns a 404 Not Found response matching the stealth gateway design.
 */
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const isValid = await isAuthenticatedAdmin();
  if (!isValid) {
    notFound();
  }

  return <>{children}</>;
}
