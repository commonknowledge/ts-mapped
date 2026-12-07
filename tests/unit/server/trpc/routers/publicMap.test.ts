import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { MapStyleName } from "@/models/MapView";
import { PublicMapAccessMode } from "@/models/PublicMap";
import { CalculationType } from "@/models/shared";
import { createMap, deleteMap } from "@/server/repositories/Map";
import { findMapViewById, upsertMapView } from "@/server/repositories/MapView";
import { upsertOrganisation } from "@/server/repositories/Organisation";
import { upsertOrganisationUser } from "@/server/repositories/OrganisationUser";
import {
  applyDraft,
  findPublicMapById,
  saveDraft,
} from "@/server/repositories/PublicMap";
import { deleteUser, upsertUser } from "@/server/repositories/User";
import { mapViewRouter } from "@/server/trpc/routers/mapView";
import { publicMapRouter } from "@/server/trpc/routers/publicMap";

const baseViewConfig = {
  areaDataSourceId: "",
  areaDataColumn: "",
  calculationType: CalculationType.Avg,
  mapStyleName: MapStyleName.Light,
  showLabels: false,
  showLocations: false,
  showMembers: false,
  showTurf: false,
};

function makeDraft(name: string) {
  return {
    host: "",
    name,
    description: "",
    descriptionLong: "",
    descriptionLink: "",
    imageUrl: "",
    published: true,
    colorScheme: "red",
    clusteringEnabled: true,
    accessMode: PublicMapAccessMode.Open,
    moderatorEmails: [],
    embedOrigins: [],
    dataSourceConfigs: [],
  };
}

async function createMember(organisationId: string) {
  const user = await upsertUser({
    email: `test-${uuidv4()}@example.com`,
    password: "test-password-123",
    name: "Test User",
    avatarUrl: null,
  });
  await upsertOrganisationUser({ organisationId, userId: user.id });
  return user;
}

async function createMapWithView(organisationId: string) {
  const map = await createMap(organisationId, `Map ${uuidv4()}`);
  const viewId = uuidv4();
  await upsertMapView({
    id: viewId,
    mapId: map.id,
    name: "Test View",
    position: 0,
    config: baseViewConfig,
    dataSourceViews: [],
  });
  return { mapId: map.id, viewId };
}

type TestUser = Awaited<ReturnType<typeof createMember>>;

function publicMapCaller(user: TestUser) {
  return publicMapRouter.createCaller({ user, ip: "127.0.0.1" });
}

// A member of one organisation must not be able to change another
// organisation's public map by sending that map's view id alongside a map
// they can write to.
describe("public map views from another organisation", () => {
  let victim: { mapId: string; viewId: string };
  let attacker: { mapId: string; viewId: string };
  let attackerUser: TestUser;
  let victimUser: TestUser;
  let victimPublicMapId: string;

  beforeAll(async () => {
    const victimOrg = await upsertOrganisation({
      name: `Victim Org ${uuidv4()}`,
    });
    const attackerOrg = await upsertOrganisation({
      name: `Attacker Org ${uuidv4()}`,
    });
    victimUser = await createMember(victimOrg.id);
    attackerUser = await createMember(attackerOrg.id);
    victim = await createMapWithView(victimOrg.id);
    attacker = await createMapWithView(attackerOrg.id);

    victimPublicMapId = uuidv4();
    await applyDraft({
      id: victimPublicMapId,
      mapId: victim.mapId,
      viewId: victim.viewId,
      draft: makeDraft("Victim Map"),
    });
    // Give the victim's public map a draft, so discardDraft has one to clear
    await saveDraft({
      id: victimPublicMapId,
      mapId: victim.mapId,
      viewId: victim.viewId,
      draft: makeDraft("Victim Draft"),
    });
  });

  afterAll(async () => {
    await deleteMap(victim.mapId);
    await deleteMap(attacker.mapId);
    await deleteUser(victimUser.id);
    await deleteUser(attackerUser.id);
  });

  test("applyDraft is refused", async () => {
    await expect(
      publicMapCaller(attackerUser).applyDraft({
        mapId: attacker.mapId,
        viewId: victim.viewId,
        publicMapId: uuidv4(),
        draft: makeDraft("Hijacked"),
      }),
    ).rejects.toThrow("View not found");

    const publicMap = await findPublicMapById(victimPublicMapId);
    expect(publicMap?.name).toBe("Victim Map");
    expect(publicMap?.mapId).toBe(victim.mapId);
  });

  test("saveDraft is refused", async () => {
    await expect(
      publicMapCaller(attackerUser).saveDraft({
        mapId: attacker.mapId,
        viewId: victim.viewId,
        publicMapId: uuidv4(),
        draft: makeDraft("Hijacked"),
      }),
    ).rejects.toThrow("View not found");

    const publicMap = await findPublicMapById(victimPublicMapId);
    expect(publicMap?.draft?.name).toBe("Victim Draft");
  });

  test("discardDraft is refused", async () => {
    await expect(
      publicMapCaller(attackerUser).discardDraft({
        mapId: attacker.mapId,
        viewId: victim.viewId,
      }),
    ).rejects.toThrow("View not found");

    const publicMap = await findPublicMapById(victimPublicMapId);
    expect(publicMap?.draft).not.toBeNull();
  });

  test("mapView.delete is refused", async () => {
    await expect(
      mapViewRouter
        .createCaller({ user: attackerUser, ip: "127.0.0.1" })
        .delete({ mapId: attacker.mapId, viewId: victim.viewId }),
    ).rejects.toThrow("View not found");

    expect(await findMapViewById(victim.viewId)).toBeDefined();
    expect(await findPublicMapById(victimPublicMapId)).toBeDefined();
  });

  test("the owner can still apply a draft to their own view", async () => {
    const result = await publicMapCaller(victimUser).applyDraft({
      mapId: victim.mapId,
      viewId: victim.viewId,
      publicMapId: victimPublicMapId,
      draft: makeDraft("Victim Map Renamed"),
    });
    expect(result.name).toBe("Victim Map Renamed");
  });
});
