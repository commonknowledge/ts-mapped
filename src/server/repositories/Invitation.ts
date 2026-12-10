import { sql } from "kysely";
import { db } from "@/server/services/database";
import { upsertOrganisationUser } from "./OrganisationUser";
import type {
  InvitationUpdate,
  NewInvitation,
} from "@/server/models/Invitation";

export function createInvitation(invitation: NewInvitation) {
  return db
    .insertInto("invitation")
    .values(invitation)
    .returningAll()
    .executeTakeFirstOrThrow();
}

export function listPendingInvitations(senderOrganisationId: string) {
  return db
    .selectFrom("invitation")
    .leftJoin("organisation", "invitation.organisationId", "organisation.id")
    .where("invitation.userId", "is", null)
    .where("invitation.used", "=", false)
    .where("invitation.senderOrganisationId", "=", senderOrganisationId)
    .select([
      "invitation.id",
      "invitation.email",
      "invitation.name",
      "invitation.organisationId",
      "invitation.createdAt",
      "organisation.name as organisationName",
    ])
    .orderBy("organisation.name", "asc")
    .orderBy("invitation.name", "asc")
    .execute();
}

export function findInvitationById(id: string) {
  return db
    .selectFrom("invitation")
    .where("id", "=", id)
    .selectAll()
    .executeTakeFirst();
}

export function findAndUseInvitation(id: string) {
  return db
    .updateTable("invitation")
    .where("id", "=", id)
    .where("used", "=", false)
    .set({
      used: true,
      updatedAt: sql`CURRENT_TIMESTAMP`,
    })
    .returningAll()
    .executeTakeFirstOrThrow();
}

export function findPendingInvitationsByEmail(email: string) {
  return db
    .selectFrom("invitation")
    .leftJoin("organisation", "invitation.organisationId", "organisation.id")
    .where("invitation.email", "=", email)
    .where("invitation.used", "=", false)
    .select([
      "invitation.id",
      "invitation.email",
      "invitation.name",
      "invitation.organisationId",
      "invitation.createdAt",
      "organisation.name as organisationName",
    ])
    .orderBy("invitation.createdAt", "desc")
    .execute();
}

export function updateInvitation(id: string, data: InvitationUpdate) {
  return db
    .updateTable("invitation")
    .where("id", "=", id)
    .set({
      ...data,
      updatedAt: sql`CURRENT_TIMESTAMP`,
    })
    .returningAll()
    .executeTakeFirstOrThrow();
}

/**
 * Accepts an invitation for a user signing in with WorkOS, all or nothing:
 * marks it used, creates the user if `existingUserId` is not given, and adds
 * the user to the invited organisation. If any step fails, the invitation
 * stays unused so the link can be tried again.
 *
 * A trial invitation only gives a trial to a user it creates. Existing users
 * keep the access they have.
 *
 * Throws NoResultError if the invitation has already been used.
 */
export function acceptInvitation({
  invitationId,
  existingUserId,
  workosUserId,
}: {
  invitationId: string;
  existingUserId: string | null;
  workosUserId: string;
}) {
  return db.transaction().execute(async (tx) => {
    const invitation = await tx
      .updateTable("invitation")
      .where("id", "=", invitationId)
      .where("used", "=", false)
      .set({ used: true, updatedAt: sql`CURRENT_TIMESTAMP` })
      .returningAll()
      .executeTakeFirstOrThrow();

    let user;
    if (existingUserId) {
      user = await tx
        .selectFrom("user")
        .where("id", "=", existingUserId)
        .selectAll()
        .executeTakeFirstOrThrow();
    } else {
      const trialEndsAt = invitation.trialDays
        ? new Date(
            Date.now() + invitation.trialDays * 24 * 60 * 60 * 1000,
          ).toISOString()
        : undefined;
      // On a clash with an unlinked user of the same email, only the link
      // is updated, so an existing user never gets a trial
      user = await tx
        .insertInto("user")
        .values({
          email: invitation.email.toLowerCase().trim(),
          name: invitation.name,
          workosUserId,
          trialEndsAt,
        })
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

    await upsertOrganisationUser(
      { organisationId: invitation.organisationId, userId: user.id },
      tx,
    );
    await tx
      .updateTable("invitation")
      .where("id", "=", invitation.id)
      .set({ userId: user.id, updatedAt: sql`CURRENT_TIMESTAMP` })
      .execute();
    return user;
  });
}
