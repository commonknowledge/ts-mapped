import { useCallback, useMemo } from "react";
import { useDataSources } from "@/hooks/useDataSources";
import {
  getEventDateFormat,
  getHidePastEvents,
  getPastEventsCutoff,
  isPastEvent,
  parseDateValue,
} from "@/utils/dataRecord";
import { MARKER_CLIENT_EXCLUDED_KEY } from "../components/Markers/utils";
import { PAST_EVENTS_FILTER_KEY } from "../publish/dateFilters";
import {
  useFilteredRecords,
  usePublicDateFilter,
  usePublicFilters,
} from "../publish/hooks/usePublicFilters";
import { usePublicMapValue } from "../publish/hooks/usePublicMap";
import type { MarkerFeature } from "@/types";
import type { Feature, FeatureCollection, Point } from "geojson";

export type VisibleMarkerProperties = MarkerFeature["properties"] & {
  [MARKER_CLIENT_EXCLUDED_KEY]?: boolean;
};

export type VisibleMarkerFeature = Feature<Point, VisibleMarkerProperties>;

interface VisibleMarkersOptions {
  dataSourceMarkers: { dataSourceId: string; markers: MarkerFeature[] };
  hideFilteredMarkers: boolean;
  filterTimeRange: { start: number; end: number } | null;
}

/**
 * A function that applies the timeline, past-events and public map filters to
 * a data source's marker features. Features hidden by the public map filters
 * are kept but flagged with MARKER_CLIENT_EXCLUDED_KEY, so cluster counts stay
 * correct.
 */
export function useFilterVisibleMarkers() {
  const filteredRecords = useFilteredRecords();
  const publicFilters = usePublicFilters();
  const publicDateFilter = usePublicDateFilter();
  const publicMap = usePublicMapValue();
  const { getDataSourceById } = useDataSources();

  return useCallback(
    ({
      dataSourceMarkers,
      hideFilteredMarkers,
      filterTimeRange,
    }: VisibleMarkersOptions): FeatureCollection<
      Point,
      VisibleMarkerProperties
    > => {
      const { dataSourceId } = dataSourceMarkers;

      // Public maps that hide past events drop them at the source level (so
      // cluster counts stay correct), unless the "Past events" filter is
      // active, in which case the client-filter exclusion below handles it.
      const dataSource = getDataSourceById(dataSourceId);
      const dataSourceConfig = publicMap?.dataSourceConfigs.find(
        (c) => c.dataSourceId === dataSourceId,
      );
      const hidePastEvents =
        Boolean(publicMap) &&
        getHidePastEvents({ dataSource, dataSourceConfig });
      const eventDateFormat = getEventDateFormat({
        dataSource,
        dataSourceConfig,
      });
      const showingPastEvents =
        publicDateFilter[dataSourceId] === PAST_EVENTS_FILTER_KEY;

      const hasClientFilters =
        Object.keys(publicFilters).length > 0 ||
        Object.values(publicDateFilter).some(Boolean);

      let features = dataSourceMarkers.markers;

      // When hideFilteredMarkers is true, remove server-side unmatched markers
      if (hideFilteredMarkers) {
        features = features.filter((f) => f.properties.matched !== false);
      }

      // Timeline filter: features must be dropped at the source level (not via
      // layer filters) so cluster counts stay correct. Records without a
      // parseable month are hidden while the filter is active.
      if (filterTimeRange !== null) {
        features = features.filter(
          (f) =>
            typeof f.properties.month === "number" &&
            f.properties.month >= filterTimeRange.start &&
            f.properties.month <= filterTimeRange.end,
        );
      }

      if (hidePastEvents && !showingPastEvents) {
        // Parsed here (not on the server) so the cutoff and the date share the
        // visitor's timezone, matching the listing in useFilteredRecords.
        const cutoff = getPastEventsCutoff();
        features = features.filter(
          (f) =>
            !isPastEvent(
              parseDateValue(f.properties.dateValue, eventDateFormat),
              cutoff,
            ),
        );
      }

      if (!hasClientFilters) {
        return {
          type: "FeatureCollection",
          features,
        };
      }

      const recordIds = new Set(
        (filteredRecords || [])
          .map((r: { id: string | number }) => r.id)
          .filter(Boolean),
      );

      const mappedFeatures = features.map((f) => ({
        ...f,
        properties: {
          ...f.properties,
          [MARKER_CLIENT_EXCLUDED_KEY]: !recordIds.has(f.properties.id),
        },
      }));

      return {
        type: "FeatureCollection",
        features: mappedFeatures,
      };
    },
    [
      filteredRecords,
      publicFilters,
      publicDateFilter,
      publicMap,
      getDataSourceById,
    ],
  );
}

/** A data source's marker features after useFilterVisibleMarkers' filters */
export function useVisibleMarkers({
  dataSourceMarkers,
  hideFilteredMarkers,
  filterTimeRange,
}: VisibleMarkersOptions) {
  const filterVisibleMarkers = useFilterVisibleMarkers();
  const { dataSourceId, markers } = dataSourceMarkers;

  return useMemo(
    () =>
      filterVisibleMarkers({
        dataSourceMarkers: { dataSourceId, markers },
        hideFilteredMarkers,
        filterTimeRange,
      }),
    [
      filterVisibleMarkers,
      dataSourceId,
      markers,
      hideFilteredMarkers,
      filterTimeRange,
    ],
  );
}
