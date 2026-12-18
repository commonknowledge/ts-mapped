import { SignJWT } from "jose";
import { v4 as uuidv4 } from "uuid";
import { afterAll, describe, expect, test, vi } from "vitest";
import { getJwtSecret } from "@/auth/jwtSecret";
import { DEFAULT_TRIAL_PERIOD_DAYS } from "@/constants";
import { SignInRefusal } from "@/models/SignIn";
import {
  acceptInvitation,
  createInvitation,
  findInvitationById,
} from "@/server/repositories/Invitation";
import { upsertOrganisation } from "@/server/repositories/Organisation";
import { findOrganisationUser } from "@/server/repositories/OrganisationUser";
import {
  deleteUser,
  findUserByEmail,
  upsertUser,
} from "@/server/repositories/User";
import {
  SignInRefusedError,
  linkSignedInUser,
} from "@/server/services/workosSignIn";

vi.mock("@/server/services/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

const userEmails: string[] = [];

const newEmail = () => {
  const email = `workos-sign-in-${uuidv4()}@example.com`;
  userEmails.push(email);
  return email;
};

const workosUser = ({
  email,
  emailVerified = true,
}: {
  email: string;
  emailVerified?: boolean;
}) => ({ id: `user_${uuidv4()}`, email, emailVerified });

const createInviteToken = (invitationId: string) =>
  new SignJWT({ invitationId })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("7d")
    .sign(getJwtSecret());

const createInvite = async ({
  email,
  trialDays,
}: {
  email: string;
  trialDays?: number;
}) => {
  const org = await upsertOrganisation({ name: `Org ${uuidv4()}` });
  const invitation = await createInvitation({
    email,
    name: "Invited User",
    organisationId: org.id,
    senderOrganisationId: org.id,
    trialDays,
  });
  return { org, token: await createInviteToken(invitation.id) };
};

const expectRefusal = async (
  promise: Promise<unknown>,
  reason: SignInRefusal,
) => {
  const error = await promise.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(SignInRefusedError);
  if (error instanceof SignInRefusedError) {
    expect(error.reason).toBe(reason);
  }
};

describe("linkSignedInUser", () => {
  test("finds a user already linked to the WorkOS user", async () => {
    const email = newEmail();
    const signedIn = workosUser({ email });
    const user = await upsertUser({
      email,
      name: "Linked",
      workosUserId: signedIn.id,
    });

    const result = await linkSignedInUser({
      workosUser: signedIn,
      invitationToken: null,
    });
    expect(result.id).toBe(user.id);
  });

  test("links an unlinked user by verified email", async () => {
    const email = newEmail();
    const user = await upsertUser({ email, name: "Unlinked" });
    const signedIn = workosUser({ email: email.toUpperCase() });

    const result = await linkSignedInUser({
      workosUser: signedIn,
      invitationToken: null,
    });
    expect(result.id).toBe(user.id);
    expect(result.workosUserId).toBe(signedIn.id);
  });

  test("does not link by an unverified email", async () => {
    const email = newEmail();
    await upsertUser({ email, name: "Unlinked" });

    await expectRefusal(
      linkSignedInUser({
        workosUser: workosUser({ email, emailVerified: false }),
        invitationToken: null,
      }),
      SignInRefusal.NoAccount,
    );
    expect((await findUserByEmail(email))?.workosUserId).toBeNull();
  });

  test("does not relink a user linked to another WorkOS user", async () => {
    const email = newEmail();
    await upsertUser({ email, name: "Linked", workosUserId: "user_other" });

    await expectRefusal(
      linkSignedInUser({
        workosUser: workosUser({ email }),
        invitationToken: null,
      }),
      SignInRefusal.NoAccount,
    );
  });

  test("refuses a WorkOS user with no Mapped user or invitation", async () => {
    await expectRefusal(
      linkSignedInUser({
        workosUser: workosUser({ email: newEmail() }),
        invitationToken: null,
      }),
      SignInRefusal.NoAccount,
    );
  });

  describe("with an invitation", () => {
    test("creates the user and adds them to the organisation", async () => {
      const email = newEmail();
      const { org, token } = await createInvite({ email });
      const signedIn = workosUser({ email, emailVerified: false });

      const user = await linkSignedInUser({
        workosUser: signedIn,
        invitationToken: token,
      });
      expect(user.email).toBe(email);
      expect(user.name).toBe("Invited User");
      expect(user.workosUserId).toBe(signedIn.id);
      expect(user.trialEndsAt).toBeNull();
      expect(await findOrganisationUser(org.id, user.id)).toBeTruthy();
    });

    test("sets the trial end date for a trial invitation", async () => {
      const email = newEmail();
      const { token } = await createInvite({
        email,
        trialDays: DEFAULT_TRIAL_PERIOD_DAYS,
      });

      const user = await linkSignedInUser({
        workosUser: workosUser({ email }),
        invitationToken: token,
      });
      expect(user.trialEndsAt).toBeTruthy();
      if (!user.trialEndsAt) return;
      const days =
        (new Date(user.trialEndsAt).getTime() - Date.now()) /
        (24 * 60 * 60 * 1000);
      expect(days).toBeGreaterThan(DEFAULT_TRIAL_PERIOD_DAYS - 1);
      expect(days).toBeLessThan(DEFAULT_TRIAL_PERIOD_DAYS + 1);
    });

    test("does not overwrite an existing trial end date", async () => {
      const email = newEmail();
      const signedIn = workosUser({ email });
      const first = await createInvite({ email, trialDays: 14 });
      const firstUser = await linkSignedInUser({
        workosUser: signedIn,
        invitationToken: first.token,
      });

      const second = await createInvite({ email, trialDays: 60 });
      const secondUser = await linkSignedInUser({
        workosUser: signedIn,
        invitationToken: second.token,
      });
      expect(secondUser.id).toBe(firstUser.id);
      expect(secondUser.trialEndsAt).toEqual(firstUser.trialEndsAt);
    });

    test("does not give an existing user a trial", async () => {
      const email = newEmail();
      const signedIn = workosUser({ email });
      const existing = await upsertUser({
        email,
        name: "Existing",
        workosUserId: signedIn.id,
      });
      const { org, token } = await createInvite({
        email,
        trialDays: DEFAULT_TRIAL_PERIOD_DAYS,
      });

      const user = await linkSignedInUser({
        workosUser: signedIn,
        invitationToken: token,
      });
      expect(user.id).toBe(existing.id);
      expect(user.trialEndsAt).toBeNull();
      expect(await findOrganisationUser(org.id, user.id)).toBeTruthy();
    });

    test("leaves the invitation unused if accepting fails", async () => {
      const email = newEmail();
      const org = await upsertOrganisation({ name: `Org ${uuidv4()}` });
      const invitation = await createInvitation({
        email,
        name: "Invited User",
        organisationId: org.id,
        senderOrganisationId: org.id,
      });

      // An existing user ID that does not exist makes a later step fail
      await expect(
        acceptInvitation({
          invitationId: invitation.id,
          existingUserId: uuidv4(),
          workosUserId: `user_${uuidv4()}`,
        }),
      ).rejects.toThrow();
      expect((await findInvitationById(invitation.id))?.used).toBe(false);
    });

    test("refuses an invitation for a different email", async () => {
      const { token } = await createInvite({ email: newEmail() });

      await expectRefusal(
        linkSignedInUser({
          workosUser: workosUser({ email: newEmail() }),
          invitationToken: token,
        }),
        SignInRefusal.InvitationEmailMismatch,
      );
    });

    test("refuses an invitation that has been used", async () => {
      const email = newEmail();
      const { token } = await createInvite({ email });
      const signedIn = workosUser({ email });
      await linkSignedInUser({ workosUser: signedIn, invitationToken: token });

      await expectRefusal(
        linkSignedInUser({ workosUser: signedIn, invitationToken: token }),
        SignInRefusal.InvitationInvalid,
      );
    });

    test("refuses an invalid token", async () => {
      await expectRefusal(
        linkSignedInUser({
          workosUser: workosUser({ email: newEmail() }),
          invitationToken: "not-a-token",
        }),
        SignInRefusal.InvitationInvalid,
      );
    });
  });
});

afterAll(async () => {
  for (const email of userEmails) {
    const user = await findUserByEmail(email);
    if (user) await deleteUser(user.id);
  }
});
