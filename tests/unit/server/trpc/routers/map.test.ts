import { v4 as uuidv4 } from "uuid";
import { afterAll, describe, expect, test } from "vitest";
import {
  ColumnType,
  DataSourceRecordType,
  GeocodingType,
} from "@/models/DataSource";
import { UserRole } from "@/models/User";
import {
  createDataSource,
  deleteDataSource,
} from "@/server/repositories/DataSource";
import { findByMapViewId } from "@/server/repositories/InspectorDataSourceConfig";
import { createMap, deleteMap, updateMap } from "@/server/repositories/Map";
import { findMapViewsByMapId } from "@/server/repositories/MapView";
import { upsertOrganisation } from "@/server/repositories/Organisation";
import { upsertOrganisationUser } from "@/server/repositories/OrganisationUser";
import {
  deleteUser,
  findUserById,
  updateUserRole,
  upsertUser,
} from "@/server/repositories/User";
import { mapRouter } from "@/server/trpc/routers/map";
import { storeTestCsv } from "../../../../helpers/csv";

const userIds: string[] = [];
const mapIds: string[] = [];
const dataSourceIds: string[] = [];

async function createTestUser(role?: UserRole | null) {
  const user = await upsertUser({
    email: `test-${uuidv4()}@example.com`,
    password: "test-password-123",
    name: "Test User",
    avatarUrl: null,
  });
  userIds.push(user.id);
  if (role) {
    await updateUserRole(user.id, role);
    const updated = await findUserById(user.id);
    if (!updated) throw new Error("User not found after role update");
    return updated;
  }
  return user;
}

function makeCaller(user: Awaited<ReturnType<typeof createTestUser>> | null) {
  return mapRouter.createCaller({ user, ip: "127.0.0.1" });
}

describe("map.listAll", () => {
  test("regular user cannot list all maps", async () => {
    const regular = await createTestUser();
    const caller = makeCaller(regular);

    await expect(caller.listAll()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });

  test("unauthenticated user cannot list all maps", async () => {
    const caller = makeCaller(null);

    await expect(caller.listAll()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });

  test("advocate can list all maps and response includes views and dataSourceNames", async () => {
    const advocate = await createTestUser(UserRole.Advocate);
    const caller = makeCaller(advocate);

    const org = await upsertOrganisation({ name: `ListAll Org ${uuidv4()}` });
    const ds = await createDataSource({
      name: `Marker DS ${uuidv4()}`,
      organisationId: org.id,
      autoEnrich: false,
      autoImport: false,
      config: await storeTestCsv({
        fixture: "stats.csv",
        organisationId: org.id,
      }),
      columnDefs: [],
      columnMetadata: [],
      columnRoles: { nameColumns: ["Name"] },
      enrichments: [],
      geocodingConfig: { type: GeocodingType.None },
      public: false,
      recordType: DataSourceRecordType.Data,
    });
    dataSourceIds.push(ds.id);

    const map = await createMap(org.id, `ListAll Map ${uuidv4()}`);
    mapIds.push(map.id);
    await updateMap(map.id, {
      config: {
        markerDataSourceIds: [ds.id],
        membersDataSourceId: null,
      },
    });

    const result = await caller.listAll();
    expect(Array.isArray(result.maps)).toBe(true);
    const ours = result.maps.find((m) => m.id === map.id);
    expect(ours).toBeDefined();
    if (!ours) return;
    expect(Array.isArray(ours.views)).toBe(true);
    expect(ours.config.markerDataSourceIds).toContain(ds.id);
    expect(result.dataSourceNames[ds.id]).toBe(ds.name);
  });

  test("superadmin can list all maps", async () => {
    const superadmin = await createTestUser(UserRole.Superadmin);
    const caller = makeCaller(superadmin);

    const result = await caller.listAll();
    expect(Array.isArray(result.maps)).toBe(true);
    expect(typeof result.dataSourceNames).toBe("object");
  });
});

describe("map.createFromDataSource", () => {
  test("adds the choropleth data source to the new view's inspector", async () => {
    const user = await createTestUser();
    const caller = makeCaller(user);

    const org = await upsertOrganisation({
      name: `CreateFromDataSource Org ${uuidv4()}`,
    });
    await upsertOrganisationUser({ organisationId: org.id, userId: user.id });
    const ds = await createDataSource({
      name: `Area DS ${uuidv4()}`,
      organisationId: org.id,
      autoEnrich: false,
      autoImport: false,
      config: await storeTestCsv({
        fixture: "stats.csv",
        organisationId: org.id,
      }),
      columnDefs: [
        { name: "Code", type: ColumnType.String },
        { name: "Count", type: ColumnType.Number },
      ],
      columnMetadata: [],
      columnRoles: { nameColumns: ["Code"] },
      enrichments: [],
      geocodingConfig: { type: GeocodingType.None },
      public: false,
      recordType: DataSourceRecordType.Data,
    });
    dataSourceIds.push(ds.id);

    const map = await caller.createFromDataSource({
      organisationId: org.id,
      dataSourceId: ds.id,
    });
    mapIds.push(map.id);

    const views = await findMapViewsByMapId(map.id);
    expect(views).toHaveLength(1);
    expect(views[0].config.areaDataSourceId).toBe(ds.id);

    const inspectorConfigs = await findByMapViewId(views[0].id);
    expect(inspectorConfigs).toHaveLength(1);
    expect(inspectorConfigs[0].dataSourceId).toBe(ds.id);
    expect(inspectorConfigs[0].items.map((item) => item.type)).toEqual([
      "column",
      "column",
    ]);
  });
});

afterAll(async () => {
  for (const id of mapIds) {
    try {
      await deleteMap(id);
    } catch {
      // already deleted
    }
  }
  for (const id of dataSourceIds) {
    try {
      await deleteDataSource(id);
    } catch {
      // already deleted
    }
  }
  for (const id of userIds) {
    try {
      await deleteUser(id);
    } catch {
      // already deleted
    }
  }
});
