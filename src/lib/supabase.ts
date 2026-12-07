import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

if (!supabaseUrl) {
  console.warn("Notice: NEXT_PUBLIC_SUPABASE_URL is not set.");
}

// Client for public reads (cached at edge or directly in client views)
export const supabasePublic = createClient(
  supabaseUrl,
  supabaseAnonKey || "dummy-anon-key",
  {
    auth: {
      persistSession: false,
    },
  }
);

let cachedSupabaseAdmin: SupabaseClient | null = null;

/**
 * Resolve the privileged server-only Supabase admin client (`SEC-3.3-05`).
 * - Never falls back to `NEXT_PUBLIC_SUPABASE_ANON_KEY` or any dummy key.
 * - Throws immediately if accessed in a browser context (`typeof window !== "undefined"`).
 * - Throws clearly and safely if `NEXT_PUBLIC_SUPABASE_URL` or `SUPABASE_SERVICE_ROLE_KEY` is missing.
 */
export function getSupabaseAdminClient(): SupabaseClient {
  if (typeof window !== "undefined") {
    throw new Error(
      "Security violation: privileged supabaseAdmin client cannot be accessed in browser code."
    );
  }

  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();

  if (!url) {
    throw new Error(
      "Server configuration error: NEXT_PUBLIC_SUPABASE_URL is missing."
    );
  }

  if (!serviceRoleKey) {
    throw new Error(
      "Server configuration error: SUPABASE_SERVICE_ROLE_KEY is required for privileged database operations."
    );
  }

  if (!cachedSupabaseAdmin) {
    cachedSupabaseAdmin = createClient(url, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }

  return cachedSupabaseAdmin;
}

// Lazy server-only proxy for privileged Server Actions & server-auth helpers.
// Evaluates only when a property/method (`from`, `rpc`, `storage`, etc.) is accessed on the server,
// ensuring importing `src/lib/db-service.ts` in client components never instantiates an admin client
// or falls back to the public anon key.
export const supabaseAdmin: SupabaseClient = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    const client = getSupabaseAdminClient();
    const value = Reflect.get(client as object, prop, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});

