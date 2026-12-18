import { ADMIN_ORGANISATION_NAME, GE_DATA_SOURCE_NAME } from "@/constants";
import { AreaSetCode, AreaSetGroupCode } from "@/models/AreaSet";
import {
  DataSourceRecordType,
  DataSourceType,
  GeocodingType,
} from "@/models/DataSource";
import { ColorScheme, MapStyleName } from "@/models/MapView";
import { DEFAULT_CALCULATION_TYPE } from "@/models/shared";
import importDataSource from "@/server/jobs/importDataSource";
import {
  createDataSource,
  findCSVDataSourceByFileKeyAndOrg,
  findDataSourceById,
} from "@/server/repositories/DataSource";
import { replaceAllForMapView } from "@/server/repositories/InspectorDataSourceConfig";
import {
  createMap,
  findMapsByOrganisationId,
  updateMap,
} from "@/server/repositories/Map";
import {
  findMapViewsByMapId,
  upsertMapView,
} from "@/server/repositories/MapView";
import { upsertOrganisation } from "@/server/repositories/Organisation";
import { buildDefaultInspectorConfig } from "@/utils/inspectorConfig";
import { countDataRecordsForDataSource } from "../repositories/DataRecord";
import type { DataSource } from "@/models/DataSource";
import type { Map } from "@/models/Map";
import type { MapView } from "@/models/MapView";

const MAP_NAME = "Sample Map";
const MEMBERS_DATA_SOURCE_NAME = "Sample Members";

/**
 * Ensures that a map called "Sample Map" exists for
 * the provided organisation, with the choropleth visualisation set
 * to display the 2024 General Election Results.
 *
 * This file also includes the logic to ensure the data source exists,
 * and should be revisited when work on the movement library begins.
 */
const ensureOrganisationMap = async (orgId: string): Promise<Map> => {
  const maps = await findMapsByOrganisationId(orgId);
  let map = null;
  for (const m of maps) {
    if (m.name === MAP_NAME) {
      map = m;
      break;
    }
  }
  if (!map) {
    map = await createMap(orgId, MAP_NAME);
  }

  if (!map.config.membersDataSourceId) {
    const membersDataSource = await ensureMembersDataSource(orgId);
    await importDataSource({ dataSourceId: membersDataSource.id });
    await updateMap(map.id, {
      config: { ...map.config, membersDataSourceId: membersDataSource.id },
    });
  }

  const views = await findMapViewsByMapId(map.id);
  const electionResultsDataSource = await ensureElectionResultsDataSource();
  const electionResultsDataCount = await countDataRecordsForDataSource(
    electionResultsDataSource.id,
    null,
    null,
  );
  if (!electionResultsDataCount.total) {
    await importDataSource({ dataSourceId: electionResultsDataSource.id });
  }

  let viewWithElectionResults: MapView | null = null;
  for (const view of views) {
    const viewConfig = view.config;
    if (viewConfig.areaDataSourceId === electionResultsDataSource.id) {
      viewWithElectionResults = view;
    }
  }
  if (viewWithElectionResults) {
    return map;
  }

  const exampleView = await upsertMapView({
    name: "Example View",
    config: {
      areaDataColumn: "Lab",
      areaDataSourceId: electionResultsDataSource.id,
      areaSetGroupCode: AreaSetGroupCode.WMC24,
      calculationType: DEFAULT_CALCULATION_TYPE,
      colorScheme: ColorScheme.GreenYellowRed,
      mapStyleName: MapStyleName.Light,
      reverseColorScheme: false,
      showChoropleth: true,
      showLabels: true,
      showLocations: true,
      showMembers: true,
      showTurf: true,
    },
    mapId: map.id,
    position: 0,
    dataSourceViews: [],
  });

  // Show the choropleth data source in the inspector too. Re-read it, as
  // the import above may have only just filled in its column definitions.
  const electionResultsWithColumns =
    (await findDataSourceById(electionResultsDataSource.id)) ??
    electionResultsDataSource;
  await replaceAllForMapView({
    mapViewId: exampleView.id,
    configs: [
      buildDefaultInspectorConfig({
        dataSourceId: electionResultsDataSource.id,
        mapViewId: exampleView.id,
        position: 0,
        dataSource: electionResultsWithColumns,
      }),
    ],
  });

  return map;
};

const ensureMembersDataSource = async (orgId: string): Promise<DataSource> => {
  const fileKey = "sample/sampleMembers.csv";
  let dataSource = await findCSVDataSourceByFileKeyAndOrg(fileKey, orgId);
  if (!dataSource) {
    dataSource = await createDataSource({
      name: MEMBERS_DATA_SOURCE_NAME,
      organisationId: orgId,
      autoEnrich: false,
      autoImport: false,
      config: { type: DataSourceType.CSV, fileKey },
      columnRoles: { nameColumns: ["First name", "Last name"] },
      enrichments: [],
      geocodingConfig: {
        type: GeocodingType.Code,
        areaSetCode: AreaSetCode.PC,
        column: "Postcode",
      },
      columnDefs: [],
      columnMetadata: [],
      public: false,
      recordType: DataSourceRecordType.Members,
    });
  }
  return dataSource;
};

const ensureElectionResultsDataSource = async (): Promise<DataSource> => {
  const commonKnowledgeOrg = await upsertOrganisation({
    name: ADMIN_ORGANISATION_NAME,
  });

  const fileKey = "sample/ge2024.csv";
  let dataSource = await findCSVDataSourceByFileKeyAndOrg(
    fileKey,
    commonKnowledgeOrg.id,
  );
  if (!dataSource) {
    dataSource = await createDataSource({
      name: GE_DATA_SOURCE_NAME,
      organisationId: commonKnowledgeOrg.id,
      autoEnrich: false,
      autoImport: false,
      config: { type: DataSourceType.CSV, fileKey },
      columnRoles: { nameColumns: ["Constituency name"] },
      enrichments: [],
      geocodingConfig: {
        type: GeocodingType.Code,
        areaSetCode: AreaSetCode.WMC24,
        column: "ONS ID",
      },
      columnDefs: [],
      columnMetadata: [],
      public: true,
      recordType: DataSourceRecordType.Data,
    });
  }
  return dataSource;
};

export default ensureOrganisationMap;
