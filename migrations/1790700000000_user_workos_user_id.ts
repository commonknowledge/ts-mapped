/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Kysely } from "kysely";

/**
 * Authentication moves to WorkOS. Each user is linked to their WorkOS user
 * by `workos_user_id`. Users get linked by `bin/cmd.ts migrateUsersToWorkOS`,
 * which copies their password hashes into WorkOS, and by signing in.
 *
 * `password_hash` becomes nullable: users created from now on only have a
 * password in WorkOS. The column will be dropped once the existing hashes
 * have been imported into WorkOS in every environment.
 */
export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable("user")
    .addColumn("workosUserId", "text", (col) => col.unique())
    .execute();
  await db.schema
    .alterTable("user")
    .alterColumn("passwordHash", (col) => col.dropNotNull())
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  // Users created after the up migration have no local password hash. An
  // empty hash never verifies, so they would need a password reset.
  await db
    .updateTable("user")
    .set({ passwordHash: "" })
    .where("passwordHash", "is", null)
    .execute();
  await db.schema
    .alterTable("user")
    .alterColumn("passwordHash", (col) => col.setNotNull())
    .execute();
  await db.schema.alterTable("user").dropColumn("workosUserId").execute();
}
