import {
  applyResponseHeaders,
  authkit,
  handleAuthkitHeaders,
  partitionAuthkitHeaders,
} from "@workos-inc/authkit-nextjs";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { DEFAULT_AUTH_REDIRECT, DEV_NEXT_PUBLIC_BASE_URL } from "./constants";
import { buildCsp } from "./csp";
import type { NextRequest } from "next/server";

const isProd = process.env.NODE_ENV === "production";
const minioDomain = process.env.MINIO_DOMAIN;

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Reads and refreshes the WorkOS session. Must run on every route that
  // calls getServerSession(), which includes API routes. The upload routes
  // are left out (see the matcher) and use getRequestSession() instead.
  const { session, headers: authkitHeaders } = await authkit(request);
  const { requestHeaders, responseHeaders } = partitionAuthkitHeaders(
    request,
    authkitHeaders,
  );

  if (pathname === "/") {
    const headersList = await headers();
    const host = headersList.get("x-forwarded-host") || headersList.get("host");

    const mainHost = new URL(
      process.env.NEXT_PUBLIC_BASE_URL || DEV_NEXT_PUBLIC_BASE_URL,
    );

    if (host && host !== mainHost.host) {
      // Public map served via subdomain rewrite — allow embedding on any site
      // Clone so the query string survives (the public map page reads
      // embed.js's parameters from it)
      const url = request.nextUrl.clone();
      url.pathname = `/public/${host}`;
      const response = NextResponse.rewrite(url, {
        request: { headers: requestHeaders },
      });
      applyResponseHeaders(response, responseHeaders);
      response.headers.set(
        "Content-Security-Policy",
        buildCsp({ frameAncestors: "*", isProd, minioDomain }),
      );
      return response;
    }

    // Redirect from / to dashboard (/maps at time of writing) if user is authenticated
    if (session.user) {
      return handleAuthkitHeaders(request, authkitHeaders, {
        redirect: DEFAULT_AUTH_REDIRECT,
      });
    }
  }

  requestHeaders.set("x-pathname", pathname);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  applyResponseHeaders(response, responseHeaders);
  response.headers.set("x-pathname", pathname);
  if (!pathname.startsWith("/api/")) {
    response.headers.set(
      "Content-Security-Policy",
      buildCsp({ frameAncestors: "'self'", isProd, minioDomain }),
    );
  }
  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico, logo.svg, etc.
     * - ingest (PostHog proxy)
     * - api/upload and api/csv-upload: Next buffers a proxied request body
     *   only up to 10MB, which would cut off large uploads
     */
    "/((?!_next/static|_next/image|favicon\\.ico|logo\\..*|ingest|api/upload|api/csv-upload).*)",
  ],
};
