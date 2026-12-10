import { sql } from "kysely";
import { db } from "@/server/services/database";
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
