import {
  GenericServerException,
  NotFoundException,
  RateLimitExceededException,
} from "@workos-inc/node";
import { decodeJwt } from "jose";
import { findUserByWorkosUserId } from "@/server/repositories/User";
import logger from "@/server/services/logger";
import { getWorkOSClient, getWorkOSClientId } from "@/server/services/workos";

/**
 * Checks an email and password against WorkOS, for the places that take a
 * password directly instead of going through the AuthKit sign-in page: the
 * REST API's Basic auth, and confirming the current password before a
 * change.
 *
 * WorkOS opens a session for every successful password check. This one is
 * never used, so it is revoked straight away.
 *
 * Returns the WorkOS user ID, or null if the credentials are wrong. Users
 * who must sign in another way (SSO, or MFA once it is enabled) also get
 * null.
 */
export async function verifyWorkOSPassword({
  email,
  password,
}: {
  email: string;
  password: string;
}): Promise<string | null> {
  const workos = getWorkOSClient();
  let result;
  try {
    result = await workos.userManagement.authenticateWithPassword({
      clientId: getWorkOSClientId(),
      email,
      password,
    });
  } catch (error) {
    const isServiceError =
      error instanceof RateLimitExceededException ||
      error instanceof GenericServerException;
    if (isServiceError) {
      throw error;
    }
    logger.debug("WorkOS password check failed", { error });
    return null;
  }

  try {
    const { sid } = decodeJwt<{ sid?: string }>(result.accessToken);
    if (sid) {
      await workos.userManagement.revokeSession({ sessionId: sid });
    }
  } catch (error) {
    logger.warn("Could not revoke WorkOS password check session", { error });
  }

  return result.user.id;
}

/** Finds the Mapped user for an email and password, checked by WorkOS. */
export async function findUserByEmailAndPassword({
  email,
  password,
}: {
  email: string;
  password: string;
}) {
  const workosUserId = await verifyWorkOSPassword({ email, password });
  if (!workosUserId) {
    return null;
  }
  return (await findUserByWorkosUserId(workosUserId)) ?? null;
}

/** Deletes a WorkOS user. Already deleted users are not an error. */
export async function deleteWorkOSUser(workosUserId: string) {
  try {
    await getWorkOSClient().userManagement.deleteUser(workosUserId);
  } catch (error) {
    if (!(error instanceof NotFoundException)) {
      throw error;
    }
  }
}

/**
 * Returns the ID of the WorkOS user with this email, creating them if there
 * is none. An existing WorkOS user is left as it is: their password is not
 * overwritten.
 */
export async function findOrCreateWorkOSUser({
  email,
  name,
  mappedUserId,
  password,
}: {
  email: string;
  name: string;
  mappedUserId?: string;
  password?: { plain: string } | { phcHash: string };
}): Promise<{ workosUserId: string; created: boolean }> {
  const workos = getWorkOSClient();
  const existing = await workos.userManagement.listUsers({ email });
  if (existing.data.length) {
    return { workosUserId: existing.data[0].id, created: false };
  }

  let passwordOptions = {};
  if (password && "plain" in password) {
    passwordOptions = { password: password.plain };
  } else if (password) {
    passwordOptions = {
      passwordHash: password.phcHash,
      passwordHashType: "scrypt" as const,
    };
  }

  const created = await workos.userManagement.createUser({
    email,
    name,
    externalId: mappedUserId,
    // Mapped users were all invited by email, so their address is known good
    emailVerified: true,
    ...passwordOptions,
  });
  return { workosUserId: created.id, created: true };
}

/** Whether WorkOS rejected a new password for breaking its password policy. */
export const isPasswordStrengthError = (error: unknown): boolean =>
  error !== null &&
  typeof error === "object" &&
  "code" in error &&
  error.code === "password_strength_error";
