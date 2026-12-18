import { sql } from "kysely";
import { db } from "@/server/services/database";
import type { OrganisationUserRole } from "@/models/OrganisationUser";
import type { UserRole } from "@/models/User";
import type { NewUser, UserUpdate } from "@/server/models/User";

/**
 * Creates a user, or links an existing user with the same email to a WorkOS
 * user. The password, if any, lives in WorkOS.
 */
export async function upsertUser(
  user: Pick<NewUser, "email" | "name" | "avatarUrl" | "workosUserId">,
) {
  return db
    .insertInto("user")
    .values({ ...user, email: user.email.toLowerCase().trim() })
    .onConflict((oc) =>
      oc.columns(["email"]).doUpdateSet((eb) => ({
        workosUserId: eb.fn.coalesce(
          "excluded.workosUserId",
          "user.workosUserId",
        ),
      })),
    )
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function deleteUser(id: string) {
  return db.deleteFrom("user").where("id", "=", id).executeTakeFirstOrThrow();
}

export async function findUserById(id: string) {
  return db
    .selectFrom("user")
    .where("id", "=", id)
    .selectAll()
    .executeTakeFirst();
}

export async function findUserByEmail(email: string) {
  return db
    .selectFrom("user")
    .where("email", "=", email)
    .selectAll()
    .executeTakeFirst();
}

export async function findUserByWorkosUserId(workosUserId: string) {
  return db
    .selectFrom("user")
    .where("workosUserId", "=", workosUserId)
    .selectAll()
    .executeTakeFirst();
}

export async function setUserWorkosUserId({
  id,
  workosUserId,
}: {
  id: string;
  workosUserId: string;
}) {
  return db
    .updateTable("user")
    .where("id", "=", id)
    .set({ workosUserId })
    .returningAll()
    .executeTakeFirstOrThrow();
}

/** Users not yet linked to WorkOS, for `migrateUsersToWorkOS`. */
export async function listUsersWithoutWorkosUserId() {
  return db
    .selectFrom("user")
    .where("workosUserId", "is", null)
    .selectAll()
    .orderBy("createdAt")
    .execute();
}

export function listUsers() {
  return db
    .selectFrom("user")
    .leftJoin("organisationUser", "user.id", "organisationUser.userId")
    .leftJoin(
      "organisation",
      "organisationUser.organisationId",
      "organisation.id",
    )
    .selectAll("user")
    .select(
      sql<{ id: string; name: string; role: OrganisationUserRole }[]>`COALESCE(
        jsonb_agg(
          jsonb_build_object('id', organisation.id, 'name', organisation.name, 'role', organisation_user.role)
          ORDER BY organisation.name
        ) FILTER (WHERE organisation.id IS NOT NULL),
        '[]'::jsonb
      )`.as("organisations"),
    )
    .groupBy("user.id")
    .orderBy("email")
    .execute();
}

export async function updateUserTrialEndsAt(id: string, trialEndsAt: Date) {
  return db
    .updateTable("user")
    .where("id", "=", id)
    .set({ trialEndsAt: trialEndsAt.toISOString() })
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function clearUserTrial(id: string) {
  return db
    .updateTable("user")
    .where("id", "=", id)
    .set({ trialEndsAt: null })
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function updateUserRole(id: string, role: UserRole | null) {
  return db
    .updateTable("user")
    .where("id", "=", id)
    .set({ role })
    .returning(["id", "email", "name", "avatarUrl", "role", "createdAt"])
    .executeTakeFirstOrThrow();
}

/**
 * Updates a user's profile. Email and password are not updated here: WorkOS
 * owns them.
 */
export async function updateUser(
  id: string,
  data: Pick<UserUpdate, "name" | "avatarUrl">,
) {
  return db
    .updateTable("user")
    .where("id", "=", id)
    .set({ name: data.name, avatarUrl: data.avatarUrl })
    .returning(["id", "email", "name", "avatarUrl", "createdAt"])
    .executeTakeFirstOrThrow();
}
