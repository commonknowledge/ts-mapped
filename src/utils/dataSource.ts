import { AreaSetCode } from "@/models/AreaSet";
import { DataSourceRecordType, GeocodingType } from "@/models/DataSource";
import type { DataSource } from "@/models/DataSource";

/**
 * The area set whose boundaries a reference data source is drawn with on a
 * public map, or null when it is drawn as markers.
 *
 * Only reference data ("Data") sources geocoded by an area code or name are
 * drawn as areas. Postcodes are excluded: their polygons aren't available.
 */
export const getPublicMapAreaSetCode = (
  dataSource: Pick<DataSource, "recordType" | "geocodingConfig">,
): AreaSetCode | null => {
  if (dataSource.recordType !== DataSourceRecordType.Data) {
    return null;
  }
  const { geocodingConfig } = dataSource;
  const isAreaGeocoded =
    geocodingConfig.type === GeocodingType.Code ||
    geocodingConfig.type === GeocodingType.Name;
  if (!isAreaGeocoded || geocodingConfig.areaSetCode === AreaSetCode.PC) {
    return null;
  }
  return geocodingConfig.areaSetCode;
};
