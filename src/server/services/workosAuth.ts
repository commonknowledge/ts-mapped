import { createHmac } from "crypto";
import {
  NotFoundException,
  RateLimitExceededException,
} from "@workos-inc/node";
import { decodeJwt } from "jose";
import { NextResponse } from "next/server";
import {
  REST_AUTH_CACHE_KEY_PREFIX,
  REST_AUTH_CACHE_LIFETIME_SECONDS,
} from "@/constants";
import { findUserByWorkosUserId } from "@/server/repositories/User";
import logger from "@/server/services/logger";
import { getClient as getRedisClient } from "@/server/services/redis";
import { getWorkOSClient, getWorkOSClientId } from "@/server/services/workos";
import { isWorkOSCredentialError } from "@/server/utils/workosErrors";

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
 * null. Anything else, such as a bad API key, a rate limit or an outage, is
 * thrown, so it is not mistaken for a wrong password.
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
    if (!isWorkOSCredentialError(error)) {
      throw error;
    }
    logger.debug("WorkOS password check refused", { error });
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

/**
 * Finds the Mapped user for an email and password, for the REST API's Basic
 * auth. Checked by WorkOS, with each successful check cached briefly so that
 * clients polling the API don't call WorkOS on every request. The cache key
 * is an HMAC of the credentials, so they are never stored. A changed
 * password keeps working through the API until its entry expires.
 *
 * Throws if WorkOS cannot be reached or refuses the check for a reason other
 * than the credentials (see verifyWorkOSPassword).
 */
export async function findUserByEmailAndPassword({
  email,
  password,
}: {
  email: string;
  password: string;
}) {
  const redis = getRedisClient();
  const cacheKey = `${REST_AUTH_CACHE_KEY_PREFIX}${createHmac(
    "sha256",
    process.env.JWT_SECRET || "",
  )
    .update(`${email}:${password}`)
    .digest("hex")}`;

  let workosUserId = await redis.get(cacheKey);
  if (!workosUserId) {
    workosUserId = await verifyWorkOSPassword({ email, password });
    if (!workosUserId) {
      return null;
    }
    await redis.set(
      cacheKey,
      workosUserId,
      "EX",
      REST_AUTH_CACHE_LIFETIME_SECONDS,
    );
  }
  return (await findUserByWorkosUserId(workosUserId)) ?? null;
}

/**
 * The REST API response for a password check that WorkOS could not make:
 * 429 if WorkOS is rate limiting us, otherwise 503.
 */
export function passwordCheckUnavailableResponse(error: unknown) {
  const isRateLimited = error instanceof RateLimitExceededException;
  logger.error("REST API password check failed", { error });
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (isRateLimited && error.retryAfter) {
    headers["Retry-After"] = String(error.retryAfter);
  }
  return new NextResponse(
    JSON.stringify({
      error: isRateLimited
        ? "Too many requests, please try again later"
        : "Authentication is temporarily unavailable",
    }),
    { status: isRateLimited ? 429 : 503, headers },
  );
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
