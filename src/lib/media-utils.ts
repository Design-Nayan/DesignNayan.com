/**
 * Pure, client-safe media MIME normalization utility (MED-01).
 * No Supabase, server-only, environment, database, or network dependencies.
 */
export function normalizeMediaMimeType(contentType?: string | null): string {
  const normalized = (contentType || "").toLowerCase().trim();
  if (normalized === "image/jpg") {
    return "image/jpeg";
  }
  return normalized;
}
