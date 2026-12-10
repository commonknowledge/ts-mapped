import {
  listUsersWithoutWorkosUserId,
  setUserWorkosUserId,
} from "@/server/repositories/User";
import logger from "@/server/services/logger";
import { findOrCreateWorkOSUser } from "@/server/services/workosAuth";
import { toWorkOSPasswordHash } from "@/server/utils/workosPasswordHash";

/**
 * Copies users who are not yet linked to WorkOS into WorkOS, with their
 * password hashes, so they can keep signing in with their current password.
 * Safe to run more than once: linked users are skipped, and users who
 * already exist in WorkOS are linked without changing their password.
 */
export default async function migrateUsersToWorkOS({
  dryRun,
  email,
}: {
  dryRun: boolean;
  email?: string;
}) {
  const users = (await listUsersWithoutWorkosUserId()).filter(
    (user) => !email || user.email === email.toLowerCase().trim(),
  );
  logger.info(
    `${users.length} user(s) to migrate to WorkOS${dryRun ? " (dry run)" : ""}`,
  );

  let failures = 0;
  for (const user of users) {
    const phcHash = user.passwordHash
      ? toWorkOSPasswordHash(user.passwordHash)
      : null;
    if (!phcHash) {
      logger.warn(
        `${user.email} has no usable password hash, so will need to reset their password`,
      );
    }
    if (dryRun) {
      continue;
    }

    try {
      const { workosUserId, created } = await findOrCreateWorkOSUser({
        email: user.email,
        name: user.name,
        mappedUserId: user.id,
        password: phcHash ? { phcHash } : undefined,
      });
      await setUserWorkosUserId({ id: user.id, workosUserId });
      logger.info(
        `${created ? "Created" : "Linked existing"} WorkOS user ${workosUserId} for ${user.email}`,
      );
    } catch (error) {
      failures++;
      logger.error(`Could not migrate ${user.email} to WorkOS`, { error });
    }
  }

  logger.info(`Finished migrating users to WorkOS, ${failures} failure(s)`);
}
