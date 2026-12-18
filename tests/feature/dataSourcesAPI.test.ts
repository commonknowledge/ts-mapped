import { NextRequest } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/rest/data-sources/route";
import {
  ColumnType,
  DataSourceRecordType,
  DataSourceType,
  GeocodingType,
} from "@/models/DataSource";
import { createDataSource } from "@/server/repositories/DataSource";
import { upsertOrganisation } from "@/server/repositories/Organisation";
import { upsertUser } from "@/server/repositories/User";
import { db } from "@/server/services/database";
import { createCsvFileKey } from "@/server/services/minio";
import {
  FAKE_UNAVAILABLE_EMAIL,
  addFakeWorkOSAccount,
} from "../helpers/fakeWorkOS";

// Hoisted above the imports, so the helper must be imported inside
vi.mock(
  "@/server/services/workos",
  async () => (await import("../helpers/fakeWorkOS")).fakeWorkOSModule,
);

describe("Data sources REST API", () => {
  const testPassword = "testPassword123";
  const colonPassword = "test:password:123";
  let testUser: Awaited<ReturnType<typeof upsertUser>>;
  let testUserWithColonPassword: Awaited<ReturnType<typeof upsertUser>>;
  let organisationOne: Awaited<ReturnType<typeof upsertOrganisation>>;
  let organisationTwo: Awaited<ReturnType<typeof upsertOrganisation>>;
  let organisationThree: Awaited<ReturnType<typeof upsertOrganisation>>;
  let dataSourceOne: Awaited<ReturnType<typeof createDataSource>>;
  let dataSourceTwo: Awaited<ReturnType<typeof createDataSource>>;
  let dataSourceThree: Awaited<ReturnType<typeof createDataSource>>;

  beforeAll(async () => {
    testUser = await upsertUser(
      withFakeWorkOSAccount({
        email: `test-data-sources-${uuidv4()}@example.com`,
        password: testPassword,
        name: "Test User",
      }),
    );
    testUserWithColonPassword = await upsertUser(
      withFakeWorkOSAccount({
        email: `test-data-sources-colon-${uuidv4()}@example.com`,
        password: colonPassword,
        name: "Test User Colon Password",
      }),
    );

    organisationOne = await upsertOrganisation({
      name: `Test Organisation One ${uuidv4()}`,
    });
    organisationTwo = await upsertOrganisation({
      name: `Test Organisation Two ${uuidv4()}`,
    });
    organisationThree = await upsertOrganisation({
      name: `Test Organisation Three ${uuidv4()}`,
    });

    await db
      .insertInto("organisationUser")
      .values([
        { organisationId: organisationOne.id, userId: testUser.id },
        { organisationId: organisationTwo.id, userId: testUser.id },
        {
          organisationId: organisationOne.id,
          userId: testUserWithColonPassword.id,
        },
      ])
      .execute();

    dataSourceOne = await createDataSource({
      name: `Org1 Data Source ${uuidv4()}`,
      recordType: DataSourceRecordType.Locations,
      autoEnrich: false,
      autoImport: false,
      public: false,
      config: {
        type: DataSourceType.CSV,
        fileKey: createCsvFileKey(organisationOne.id),
      },
      columnDefs: [{ name: "name", type: ColumnType.String }],
      columnMetadata: [],
      columnRoles: { nameColumns: ["name"] },
      geocodingConfig: { type: GeocodingType.None },
      enrichments: [],
      organisationId: organisationOne.id,
    });

    dataSourceTwo = await createDataSource({
      name: `Org2 Data Source ${uuidv4()}`,
      recordType: DataSourceRecordType.Locations,
      autoEnrich: false,
      autoImport: false,
      public: false,
      config: {
        type: DataSourceType.CSV,
        fileKey: createCsvFileKey(organisationTwo.id),
      },
      columnDefs: [{ name: "name", type: ColumnType.String }],
      columnMetadata: [],
      columnRoles: { nameColumns: ["name"] },
      geocodingConfig: { type: GeocodingType.None },
      enrichments: [],
      organisationId: organisationTwo.id,
    });

    dataSourceThree = await createDataSource({
      name: `Org3 Data Source ${uuidv4()}`,
      recordType: DataSourceRecordType.Locations,
      autoEnrich: false,
      autoImport: false,
      public: false,
      config: {
        type: DataSourceType.CSV,
        fileKey: createCsvFileKey(organisationThree.id),
      },
      columnDefs: [{ name: "name", type: ColumnType.String }],
      columnMetadata: [],
      columnRoles: { nameColumns: ["name"] },
      geocodingConfig: { type: GeocodingType.None },
      enrichments: [],
      organisationId: organisationThree.id,
    });
  });

  it("should return 401 without authentication", async () => {
    const response = await GET(createNextRequest({ url: endpointUrl() }));
    expect(response.status).toBe(401);
  });

  it("should return 401 with invalid credentials", async () => {
    const response = await GET(
      createNextRequest({
        url: endpointUrl(),
        credentials: { email: testUser.email, password: "wrong-password" },
      }),
    );
    expect(response.status).toBe(401);
  });

  it("should return readable data sources across all user organisations", async () => {
    const response = await GET(
      createNextRequest({
        url: endpointUrl(),
        credentials: { email: testUser.email, password: testPassword },
      }),
    );

    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      id: string;
      name: string;
      organisation: { id: string; name: string };
    }[];

    expect(body).toEqual(
      expect.arrayContaining([
        {
          id: dataSourceOne.id,
          name: dataSourceOne.name,
          organisation: {
            id: organisationOne.id,
            name: organisationOne.name,
          },
        },
        {
          id: dataSourceTwo.id,
          name: dataSourceTwo.name,
          organisation: {
            id: organisationTwo.id,
            name: organisationTwo.name,
          },
        },
      ]),
    );
    expect(body.find((item) => item.id === dataSourceThree.id)).toBeUndefined();
  });

  it("should accept case-insensitive basic auth scheme with extra spaces", async () => {
    const response = await GET(
      createNextRequest({
        url: endpointUrl(),
        credentials: { email: testUser.email, password: testPassword },
        scheme: "basic",
        spacing: "  ",
      }),
    );
    expect(response.status).toBe(200);
  });

  it("should return 503 when WorkOS cannot check the password", async () => {
    const response = await GET(
      createNextRequest({
        url: endpointUrl(),
        credentials: { email: FAKE_UNAVAILABLE_EMAIL, password: "anything" },
      }),
    );
    expect(response.status).toBe(503);
  });

  it("should authenticate when password contains colons", async () => {
    const response = await GET(
      createNextRequest({
        url: endpointUrl(),
        credentials: {
          email: testUserWithColonPassword.email,
          password: colonPassword,
        },
      }),
    );
    expect(response.status).toBe(200);
  });

  it("should reject invalid credentials when password contains colons", async () => {
    const response = await GET(
      createNextRequest({
        url: endpointUrl(),
        credentials: {
          email: testUserWithColonPassword.email,
          password: `${colonPassword}-invalid`,
        },
      }),
    );
    expect(response.status).toBe(401);
  });
});

const endpointUrl = () => "http://localhost:3000/api/rest/data-sources";

const createNextRequest = ({
  url,
  credentials,
  scheme = "Basic",
  spacing = " ",
}: {
  url: string;
  credentials?: { email: string; password: string } | null | undefined;
  scheme?: string;
  spacing?: string;
}) => {
  const authorization = credentials
    ? Buffer.from(`${credentials.email}:${credentials.password}`).toString(
        "base64",
      )
    : "";
  return new NextRequest(url, {
    headers: authorization
      ? { Authorization: `${scheme}${spacing}${authorization}` }
      : {},
  });
};

function withFakeWorkOSAccount({
  email,
  password,
  name,
}: {
  email: string;
  password: string;
  name: string;
}) {
  const workosUserId = addFakeWorkOSAccount({ email, password });
  return { email, name, workosUserId };
}
