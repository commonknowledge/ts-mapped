import { useMemo } from "react";
import { MARKER_CLIENT_EXCLUDED_KEY } from "../components/Markers/utils";
import { useDataSourceAreaLayers } from "./useDataSourceAreaLayers";
import { useMarkerQueries } from "./useMarkerQueries";
import { useTimelineFilterRange } from "./useTimelineFilter";
import { useFilterVisibleMarkers } from "./useVisibleMarkers";
import type { VisibleMarkerFeature } from "./useVisibleMarkers";

/**
 * The visible records of each public map data source drawn as areas, keyed by
 * data source ID and then by area code. Unmatched records and records hidden
 * by the timeline, past-events or public map filters are left out.
 *
 * The area shading, hover popover and click selection all read this, so they
 * always agree on which records an area holds.
 */
export function useDataSourceAreaMarkers(): Map<
  string,
  Map<string, VisibleMarkerFeature[]>
> {
  const areaLayers = useDataSourceAreaLayers();
  const markerQueries = useMarkerQueries();
  const filterVisibleMarkers = useFilterVisibleMarkers();
  const getFilterRange = useTimelineFilterRange();

  return useMemo(() => {
    const markersByDataSource = new Map<
      string,
      Map<string, VisibleMarkerFeature[]>
    >();
    for (const dataSourceMarkers of markerQueries?.data ?? []) {
      const { dataSourceId } = dataSourceMarkers;
      if (!areaLayers.has(dataSourceId)) {
        continue;
      }

      const visibleMarkers = filterVisibleMarkers({
        dataSourceMarkers,
        hideFilteredMarkers: true,
        filterTimeRange: getFilterRange(dataSourceId),
      });

      const markersByArea = new Map<string, VisibleMarkerFeature[]>();
      for (const feature of visibleMarkers.features) {
        const { areaCode } = feature.properties;
        const excluded =
          feature.properties[MARKER_CLIENT_EXCLUDED_KEY] === true;
        if (!areaCode || excluded) {
          continue;
        }
        const areaMarkers = markersByArea.get(areaCode);
        if (areaMarkers) {
          areaMarkers.push(feature);
        } else {
          markersByArea.set(areaCode, [feature]);
        }
      }
      markersByDataSource.set(dataSourceId, markersByArea);
    }
    return markersByDataSource;
  }, [markerQueries, areaLayers, filterVisibleMarkers, getFilterRange]);
}
