import { handleAuth } from "@workos-inc/authkit-nextjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  DEFAULT_AUTH_REDIRECT,
  INVITATION_COOKIE_NAME,
  LOGIN_ERROR_PARAM,
} from "@/constants";
import logger from "@/server/services/logger";
import {
  SignInRefusedError,
  linkSignedInUser,
} from "@/server/services/workosSignIn";
import { getAbsoluteUrl } from "@/utils/appUrl";

// Where WorkOS sends the user after they sign in or sign up. Must match the
// redirect URI configured in the WorkOS dashboard.
export const GET = handleAuth({
  returnPathname: DEFAULT_AUTH_REDIRECT,
  baseURL: getAbsoluteUrl(),
  onSuccess: async ({ user }) => {
    const cookieStore = await cookies();
    const invitationToken =
      cookieStore.get(INVITATION_COOKIE_NAME)?.value ?? null;
    cookieStore.delete(INVITATION_COOKIE_NAME);
    // Throwing here clears the new session, and onError explains why
    await linkSignedInUser({ workosUser: user, invitationToken });
  },
  onError: async ({ error }) => {
    let reason = "failed";
    if (error instanceof SignInRefusedError) {
      reason = error.reason;
      logger.info(`Sign in refused: ${reason}`);
    } else {
      logger.warn("Sign in failed", { error });
    }
    const loginUrl = new URL(getAbsoluteUrl("/login"));
    loginUrl.searchParams.set(LOGIN_ERROR_PARAM, reason);
    return NextResponse.redirect(loginUrl);
  },
});
