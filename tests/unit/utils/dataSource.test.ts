import { describe, expect, test } from "vitest";
import { AreaSetCode } from "@/models/AreaSet";
import { DataSourceRecordType, GeocodingType } from "@/models/DataSource";
import { getPublicMapAreaSetCode } from "@/utils/dataSource";

describe("getPublicMapAreaSetCode", () => {
  test("returns the area set for a reference data source geocoded by code", () => {
    expect(
      getPublicMapAreaSetCode({
        recordType: DataSourceRecordType.Data,
        geocodingConfig: {
          type: GeocodingType.Code,
          column: "Council",
          areaSetCode: AreaSetCode.LAD25,
        },
      }),
    ).toBe(AreaSetCode.LAD25);
  });

  test("returns the area set for a reference data source geocoded by name", () => {
    expect(
      getPublicMapAreaSetCode({
        recordType: DataSourceRecordType.Data,
        geocodingConfig: {
          type: GeocodingType.Name,
          column: "Constituency",
          areaSetCode: AreaSetCode.WMC24,
        },
      }),
    ).toBe(AreaSetCode.WMC24);
  });

  test("returns null for postcodes", () => {
    expect(
      getPublicMapAreaSetCode({
        recordType: DataSourceRecordType.Data,
        geocodingConfig: {
          type: GeocodingType.Code,
          column: "Postcode",
          areaSetCode: AreaSetCode.PC,
        },
      }),
    ).toBeNull();
  });

  test("returns null for other record types", () => {
    expect(
      getPublicMapAreaSetCode({
        recordType: DataSourceRecordType.Locations,
        geocodingConfig: {
          type: GeocodingType.Code,
          column: "Council",
          areaSetCode: AreaSetCode.LAD25,
        },
      }),
    ).toBeNull();
  });

  test("returns null for point geocoding", () => {
    expect(
      getPublicMapAreaSetCode({
        recordType: DataSourceRecordType.Data,
        geocodingConfig: {
          type: GeocodingType.Coordinates,
          latitudeColumn: "lat",
          longitudeColumn: "lng",
        },
      }),
    ).toBeNull();
  });
});
