/* eslint-disable @typescript-eslint/no-explicit-any */
import { type Kysely } from "kysely";

// Per-area fill opacity (0-100). Null means the map's area opacity applies.
// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable("turf")
    .addColumn("opacityPct", "integer")
    .execute();
}

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.alterTable("turf").dropColumn("opacityPct").execute();
}
