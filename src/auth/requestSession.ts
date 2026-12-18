import {
  applyResponseHeaders,
  authkit,
  partitionAuthkitHeaders,
} from "@workos-inc/authkit-nextjs";
import { findUserByWorkosUserId } from "@/server/repositories/User";
import type { NextRequest, NextResponse } from "next/server";

/**
 * Reads the session in a route handler that the proxy does not run on, so
 * getServerSession() (which relies on the proxy) cannot be used. The upload
 * routes are left out of the proxy because Next buffers a proxied request
 * body only up to 10MB, which would cut off large uploads.
 *
 * AuthKit may refresh the session here, so pass the route's response
 * through the returned `withSessionCookies` to save the refreshed cookie.
 * Otherwise the old refresh token, now used up, signs the user out.
 */
export async function getRequestSession(request: NextRequest) {
  const { session, headers } = await authkit(request);
  const { responseHeaders } = partitionAuthkitHeaders(request, headers);
  const currentUser = session.user
    ? ((await findUserByWorkosUserId(session.user.id)) ?? null)
    : null;
  return {
    currentUser,
    withSessionCookies: <T extends NextResponse>(response: T): T => {
      applyResponseHeaders(response, responseHeaders);
      return response;
    },
  };
}
