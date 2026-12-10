import { getSignInUrl } from "@workos-inc/authkit-nextjs";
import { redirect } from "next/navigation";
import { DEFAULT_AUTH_REDIRECT } from "@/constants";
import { getSafeRedirectPath } from "@/utils/redirect";
import type { NextRequest } from "next/server";

// Starts a WorkOS sign in. getSignInUrl() sets a PKCE cookie, so it must be
// called from a route handler rather than while rendering the login page.
export async function GET(request: NextRequest) {
  const redirectTo = getSafeRedirectPath(
    request.nextUrl.searchParams.get("redirectTo"),
  );
  redirect(
    await getSignInUrl({ returnTo: redirectTo ?? DEFAULT_AUTH_REDIRECT }),
  );
}
