/**
 * Pure, isomorphic public catalog hydration contract (Step 8C-2).
 * Zero React, Supabase, environment, database, or network dependencies.
 */
export type CatalogLoadStatus = "loading" | "ready" | "error";

export interface ServerHydratedList<T> {
  items: T[];
  status: "ready" | "error";
}

export const CATALOG_CACHE_VERSION_KEY = "dn_cache_version";

/**
 * Convert a `get*FromDB()` result (`T[] | null`) into an explicit SSR hydration payload.
 * - `[]` (empty array) -> `{ items: [], status: "ready" }` (honest empty state, NOT an error)
 * - `null` (DB/network failure) -> `{ items: [], status: "error" }` (never falls back to demo data)
 */
export function createServerHydratedList<T>(dbResult: T[] | null): ServerHydratedList<T> {
  if (dbResult === null) {
    return { items: [], status: "error" };
  }
  return { items: dbResult, status: "ready" };
}

/**
 * Read the current `dn_cache_version` token safely in browser environments.
 */
export function readClientCacheVersionToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(CATALOG_CACHE_VERSION_KEY);
  } catch {
    return null;
  }
}
