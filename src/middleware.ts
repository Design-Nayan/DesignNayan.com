import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";

const COOKIE_NAME = "dn_admin_token";
const MIN_JWT_SECRET_LENGTH = 32;

function getJwtSecretKey(): Uint8Array | null {
  const secret = process.env.JWT_SECRET;
  if (typeof secret !== "string" || secret.trim().length < MIN_JWT_SECRET_LENGTH) {
    return null;
  }
  return new TextEncoder().encode(secret);
}

/**
 * Apply strict private, non-cacheable headers to all admin and authentication gateway responses (SEC-06).
 */
function applyNoStoreHeaders(response: NextResponse): NextResponse {
  response.headers.set("Cache-Control", "private, no-store, no-cache, must-revalidate");
  response.headers.set("Pragma", "no-cache");
  response.headers.set("Expires", "0");
  return response;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const token = request.cookies.get(COOKIE_NAME)?.value;
  const secretKey = getJwtSecretKey();
  let isValid = false;

  if (token && secretKey) {
    try {
      const { payload } = await jwtVerify(token, secretKey, {
        algorithms: ["HS256"],
      });
      // SEC-04: Require both role === "admin" and a non-empty credential version claim (`ver`)
      if (
        payload.role === "admin" &&
        typeof payload.ver === "string" &&
        payload.ver.length > 0
      ) {
        isValid = true;
      }
    } catch {
      isValid = false;
    }
  }

  // 1. Secret doorway: /kla-dorja-khul
  if (pathname === "/kla-dorja-khul") {
    if (isValid) {
      // Already authenticated -> go directly to dashboard
      return applyNoStoreHeaders(NextResponse.redirect(new URL("/admin", request.url)));
    }
    // Allow unauthenticated owner to see the secret login portal
    return applyNoStoreHeaders(NextResponse.next());
  }

  // 2. Protected /admin routes
  if (pathname.startsWith("/admin")) {
    if (isValid) {
      // Authenticated at Edge; Server-side AdminLayout also verifies live DB credential version (0ms revocation delay)
      return applyNoStoreHeaders(NextResponse.next());
    }

    // Unauthenticated visitor trying to probe /admin -> return 404 Not Found!
    return applyNoStoreHeaders(NextResponse.rewrite(new URL("/_not-found", request.url)));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/kla-dorja-khul"],
};
