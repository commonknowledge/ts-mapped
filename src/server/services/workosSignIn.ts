import { jwtVerify } from "jose";
import { NoResultError } from "kysely";
import { getJwtSecret } from "@/auth/jwtSecret";
import {
  findAndUseInvitation,
  findInvitationById,
  updateInvitation,
} from "@/server/repositories/Invitation";
import { upsertOrganisationUser } from "@/server/repositories/OrganisationUser";
import {
  findUserByEmail,
  findUserByWorkosUserId,
  setUserWorkosUserId,
  updateUserTrialEndsAt,
  upsertUser,
} from "@/server/repositories/User";
import logger from "@/server/services/logger";
import { SignInRefusal } from "@/models/SignIn";
import type { User } from "@/models/User";

export class SignInRefusedError extends Error {
  reason: SignInRefusal;

  constructor(reason: SignInRefusal) {
    super(`Sign in refused: ${reason}`);
    this.reason = reason;
  }
}

interface WorkOSUser {
  id: string;
  email: string;
  emailVerified: boolean;
}

/**
 * Finds the Mapped user for a WorkOS user who has just signed in, accepting
 * their pending invitation first if they have one.
 *
 * Mapped is invite only: a WorkOS user with no Mapped user and no valid
 * invitation is refused, even though WorkOS let them sign up.
 */
export async function linkSignedInUser({
  workosUser,
  invitationToken,
}: {
  workosUser: WorkOSUser;
  invitationToken: string | null;
}): Promise<User> {
  const user = await findLinkedUser(workosUser);
  if (invitationToken) {
    return acceptInvitation({ token: invitationToken, workosUser, user });
  }
  if (!user) {
    throw new SignInRefusedError(SignInRefusal.NoAccount);
  }
  return user;
}

async function findLinkedUser(workosUser: WorkOSUser) {
  const linkedUser = await findUserByWorkosUserId(workosUser.id);
  if (linkedUser) {
    return linkedUser;
  }

  // Users who existed before WorkOS are normally linked by the import
  // script. Link any it missed by email, but only once WorkOS has verified
  // that the person signing in owns that email address.
  const userWithEmail = await findUserByEmail(normaliseEmail(workosUser.email));
  const canLink =
    userWithEmail && !userWithEmail.workosUserId && workosUser.emailVerified;
  if (!canLink) {
    return null;
  }
  return setUserWorkosUserId({
    id: userWithEmail.id,
    workosUserId: workosUser.id,
  });
}

async function acceptInvitation({
  token,
  workosUser,
  user,
}: {
  token: string;
  workosUser: WorkOSUser;
  user: User | null;
}): Promise<User> {
  let invitationId;
  try {
    const { payload } = await jwtVerify<{ invitationId: string }>(
      token,
      getJwtSecret(),
    );
    invitationId = payload.invitationId;
  } catch (error) {
    logger.info("Invalid invitation token at sign in", { error });
    throw new SignInRefusedError(SignInRefusal.InvitationInvalid);
  }

  const invitation = await findInvitationById(invitationId);
  if (!invitation || invitation.used) {
    throw new SignInRefusedError(SignInRefusal.InvitationInvalid);
  }

  // The invitation was emailed to this address, so holding the token shows
  // the person owns it. They must not use it for a different account.
  const emailMatches =
    normaliseEmail(invitation.email) === normaliseEmail(workosUser.email);
  if (!emailMatches) {
    throw new SignInRefusedError(SignInRefusal.InvitationEmailMismatch);
  }

  try {
    // Marks the invitation used, so a repeated request cannot use it again
    await findAndUseInvitation(invitation.id);
  } catch (error) {
    if (error instanceof NoResultError) {
      throw new SignInRefusedError(SignInRefusal.InvitationInvalid);
    }
    throw error;
  }

  let invitedUser =
    user ??
    (await upsertUser({
      email: invitation.email,
      name: invitation.name,
      workosUserId: workosUser.id,
    }));

  if (invitation.trialDays && !invitedUser.trialEndsAt) {
    const trialEndsAt = new Date(
      Date.now() + invitation.trialDays * 24 * 60 * 60 * 1000,
    );
    invitedUser = await updateUserTrialEndsAt(invitedUser.id, trialEndsAt);
  }

  await upsertOrganisationUser({
    organisationId: invitation.organisationId,
    userId: invitedUser.id,
  });
  await updateInvitation(invitation.id, { userId: invitedUser.id });
  return invitedUser;
}

const normaliseEmail = (email: string) => email.toLowerCase().trim();
