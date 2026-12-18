import { getSignUpUrl } from "@workos-inc/authkit-nextjs";
import { jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getJwtSecret } from "@/auth/jwtSecret";
import {
  DEFAULT_AUTH_REDIRECT,
  INVITATION_COOKIE_LIFETIME_SECONDS,
  INVITATION_COOKIE_NAME,
  LOGIN_ERROR_PARAM,
} from "@/constants";
import { SignInRefusal } from "@/models/SignIn";
import { findInvitationById } from "@/server/repositories/Invitation";
import type { NextRequest } from "next/server";

// Sends an invited person to the WorkOS sign up page. The invitation token
// rides along in a cookie, and the callback route accepts the invitation
// once they have signed up (or signed in, if they already have an account).
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") ?? "";
  const invitation = await findValidInvitation(token);
  if (!invitation) {
    redirect(`/login?${LOGIN_ERROR_PARAM}=${SignInRefusal.InvitationInvalid}`);
  }

  const cookieStore = await cookies();
  cookieStore.set(INVITATION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: INVITATION_COOKIE_LIFETIME_SECONDS,
  });

  redirect(
    await getSignUpUrl({
      loginHint: invitation.email,
      returnTo: DEFAULT_AUTH_REDIRECT,
    }),
  );
}

async function findValidInvitation(token: string) {
  try {
    const { payload } = await jwtVerify<{ invitationId: string }>(
      token,
      getJwtSecret(),
    );
    const invitation = await findInvitationById(payload.invitationId);
    return invitation && !invitation.used ? invitation : null;
  } catch {
    return null;
  }
}
