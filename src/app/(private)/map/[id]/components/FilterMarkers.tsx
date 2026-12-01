import { bbox, circle } from "@turf/turf";
import { useEffect, useMemo, useRef } from "react";
import { Layer, Source } from "react-map-gl/mapbox";
import {
  useFitPadding,
  useFitToAllMarkers,
} from "@/app/(private)/map/[id]/hooks/useFitToAllMarkers";
import { useMapConfig } from "@/app/(private)/map/[id]/hooks/useMapConfig";
import { useMapViews } from "@/app/(private)/map/[id]/hooks/useMapViews";
import { useMarkerQueries } from "@/app/(private)/map/[id]/hooks/useMarkerQueries";
import { usePlacedMarkersQuery } from "@/app/(private)/map/[id]/hooks/usePlacedMarkers";
import { useTable } from "@/app/(private)/map/[id]/hooks/useTable";
import { useTurfsQuery } from "@/app/(private)/map/[id]/hooks/useTurfsQuery";
import { parseTurfPolygon } from "@/models/Turf";
import { useMapRef } from "../hooks/useMapCore";
import { mapColors } from "../styles";
import type { RecordFilterInput } from "@/models/MapView";
import type {
  Feature,
  FeatureCollection,
  GeoJsonProperties,
  MultiPolygon,
  Polygon,
} from "geojson";
import type { LngLatBoundsLike } from "mapbox-gl";

export default function FilterMarkers() {
  const mapRef = useMapRef();
  const { mapConfig } = useMapConfig();
  const { view } = useMapViews();
  const markerQueries = useMarkerQueries();
  const { data: turfs = [] } = useTurfsQuery();
  const { data: placedMarkers = [] } = usePlacedMarkersQuery();

  const { selectedDataSourceId } = useTable();

  const memberMarkers = useMemo(
    () =>
      markerQueries?.data.find(
        (dsm) => dsm.dataSourceId === mapConfig.membersDataSourceId,
      ),
    [markerQueries, mapConfig.membersDataSourceId],
  );

  const otherMarkers = useMemo(
    () =>
      mapConfig.markerDataSourceIds.map((id) =>
        markerQueries?.data.find((dsm) => dsm.dataSourceId === id),
      ),
    [markerQueries, mapConfig.markerDataSourceIds],
  );

  const { memberFilterMarkers, otherFilterMarkers } = useMemo(() => {
    let memberFilterMarkers: Feature<Polygon, GeoJsonProperties>[] = [];
    let otherFilterMarkers: Feature<Polygon, GeoJsonProperties>[] = [];
    // For each data source being filtered, get the markers that are being used
    for (const dataSourceView of view?.dataSourceViews || []) {
      // Get the marker IDs from the filter
      const filterMarkers = getFilterMarkers(dataSourceView.filter);
      // Create a GeoJSON feature for each marker in the filter, with the radius in the feature properties
      const filterMarkerFeatures = filterMarkers
        .map((filterMarker) => {
          if (filterMarker.placedMarkerId) {
            const placedMarker = placedMarkers.find(
              (placedMarker) => placedMarker.id === filterMarker.placedMarkerId,
            );
            if (placedMarker) {
              return circle(
                [placedMarker.point.lng, placedMarker.point.lat],
                filterMarker.radius,
                {
                  units: "kilometers",
                  properties: {
                    fill: mapColors.markers.color,
                  },
                },
              );
            }
          }
          if (filterMarker.dataRecordId && filterMarker.dataSourceId) {
            const allMarkers =
              filterMarker.dataSourceId === mapConfig.membersDataSourceId
                ? memberMarkers
                : otherMarkers.find(
                    (dsm) => dsm?.dataSourceId === filterMarker.dataSourceId,
                  );
            const marker = allMarkers?.markers?.find(
              (feature) => feature.properties.id === filterMarker.dataRecordId,
            );
            if (marker) {
              return circle(marker.geometry.coordinates, filterMarker.radius, {
                units: "kilometers",
                properties: {
                  fill:
                    filterMarker.dataSourceId === mapConfig.membersDataSourceId
                      ? mapColors.member.color
                      : mapColors.markers.color,
                },
              });
            }
          }
        })
        .filter((f) => f !== undefined);

      if (dataSourceView.dataSourceId === mapConfig.membersDataSourceId) {
        memberFilterMarkers = filterMarkerFeatures;
      } else {
        otherFilterMarkers = otherFilterMarkers.concat(filterMarkerFeatures);
      }
    }

    return {
      memberFilterMarkers,
      otherFilterMarkers,
    };
  }, [
    mapConfig.membersDataSourceId,
    memberMarkers,
    otherMarkers,
    placedMarkers,
    view?.dataSourceViews,
  ]);

  const filterTurfs: (Polygon | MultiPolygon)[] = useMemo(() => {
    let filterTurfs: (Polygon | MultiPolygon)[] = [];
    for (const dataSourceView of view?.dataSourceViews || []) {
      const filter = dataSourceView.filter;
      const dataSourceTurfs = getFilterTurfs(filter)
        .map((turfId) => {
          const polygon = turfs?.find((t) => t.id === turfId)?.polygon;
          return polygon ? parseTurfPolygon(polygon) : undefined;
        })
        .filter((t) => t !== undefined);
      filterTurfs = filterTurfs.concat(dataSourceTurfs);
    }
    return filterTurfs;
  }, [turfs, view?.dataSourceViews]);

  // A stable summary of the location filters (markers and turfs) across all
  // data sources. The map is only moved when this (or the open table's
  // filters) changes, not when the marker or turf queries refetch.
  const { locationFilterKey, locationFilterCount } = useMemo(() => {
    const summary = [];
    let count = 0;
    for (const dataSourceView of view?.dataSourceViews || []) {
      const markers = getFilterMarkers(dataSourceView.filter);
      const turfIds = getFilterTurfs(dataSourceView.filter);
      count += markers.length + turfIds.length;
      summary.push([dataSourceView.dataSourceId, markers, turfIds]);
    }
    return {
      locationFilterKey: JSON.stringify(summary),
      locationFilterCount: count,
    };
  }, [view?.dataSourceViews]);

  const selectedDataSourceView = view?.dataSourceViews.find(
    (dsv) => dsv.dataSourceId === selectedDataSourceId,
  );
  const selectedFiltersEmpty =
    !selectedDataSourceView?.filter.children?.length &&
    !selectedDataSourceView?.search;

  const fitToAllMarkers = useFitToAllMarkers();
  const fitPadding = useFitPadding();

  // What the open table's filters looked like the last time the effect ran
  const previousRef = useRef<{
    dataSourceId: string;
    filtersEmpty: boolean;
    locationFilterKey: string;
  } | null>(null);
  // A fit that is waiting for marker / turf data to load
  const pendingFitRef = useRef<"locationFilters" | "allMarkers" | null>(null);

  // Move the map when the filters change, to show the user what they now cover:
  // - location filters changed: fit to the remaining location filters
  // - the open table's filters were cleared: fit to any location filters left
  //   on other data sources, otherwise reset to the initial (all markers) view
  // Opening or switching table does not move the map.
  useEffect(() => {
    const previous = previousRef.current;
    previousRef.current = {
      dataSourceId: selectedDataSourceId,
      filtersEmpty: selectedFiltersEmpty,
      locationFilterKey,
    };

    if (!selectedDataSourceId) {
      pendingFitRef.current = null;
      return;
    }
    if (previous?.dataSourceId !== selectedDataSourceId) {
      pendingFitRef.current = null;
      return;
    }

    const filtersCleared = !previous.filtersEmpty && selectedFiltersEmpty;
    const locationFiltersChanged =
      previous.locationFilterKey !== locationFilterKey;
    if (filtersCleared) {
      pendingFitRef.current = locationFilterCount
        ? "locationFilters"
        : "allMarkers";
    } else if (locationFiltersChanged) {
      pendingFitRef.current = locationFilterCount ? "locationFilters" : null;
    }

    if (pendingFitRef.current === "allMarkers") {
      if (fitToAllMarkers()) {
        pendingFitRef.current = null;
      }
      return;
    }

    if (pendingFitRef.current === "locationFilters") {
      const allPolygons = memberFilterMarkers
        .concat(otherFilterMarkers)
        .map((m) => m.geometry as Polygon | MultiPolygon)
        .concat(filterTurfs);
      // Wait until every location filter has been resolved to a polygon
      if (allPolygons.length < locationFilterCount) {
        return;
      }
      const bounds = calculateBounds(allPolygons);
      if (bounds) {
        mapRef?.current?.fitBounds(bounds, {
          padding: fitPadding,
          duration: 1000,
        });
      }
      pendingFitRef.current = null;
    }
  }, [
    filterTurfs,
    fitPadding,
    fitToAllMarkers,
    locationFilterCount,
    locationFilterKey,
    mapRef,
    memberFilterMarkers,
    otherFilterMarkers,
    selectedDataSourceId,
    selectedFiltersEmpty,
  ]);

  return (
    <>
      <Markers markers={memberFilterMarkers} isMembers={true} />
      <Markers markers={otherFilterMarkers} isMembers={false} />
    </>
  );
}

function Markers({
  markers,
  isMembers,
}: {
  markers: Feature<Polygon, GeoJsonProperties>[];
  isMembers: boolean;
}) {
  const features: FeatureCollection<Polygon> = {
    type: "FeatureCollection",
    features: markers,
  };

  const layerId = `filter-markers${isMembers ? "-members" : "-other"}`;
  return (
    <Source id={layerId} type="geojson" data={features}>
      <Layer
        id={`${layerId}-fill`}
        type="fill"
        paint={{
          "fill-color": ["get", "fill"],
          "fill-opacity": 0.1,
        }}
      />
      <Layer
        id={`${layerId}-stroke`}
        type="line"
        paint={{
          "line-color": isMembers
            ? mapColors.member.color
            : mapColors.markers.color,
          "line-width": 2,
          "line-dasharray": [2, 2],
        }}
      />
    </Source>
  );
}

// Recursively get all markers in a filter
interface FilterMarkerConfig {
  placedMarkerId?: string;
  dataRecordId?: string;
  dataSourceId?: string;
  radius: number;
}
const getFilterMarkers = (filter: RecordFilterInput): FilterMarkerConfig[] => {
  let filterMarkers: FilterMarkerConfig[] = [];
  if (filter.placedMarker) {
    filterMarkers.push({
      placedMarkerId: filter.placedMarker,
      radius: filter.distance || 0,
    });
  }
  if (filter.dataRecordId && filter.dataSourceId) {
    filterMarkers.push({
      dataRecordId: filter.dataRecordId,
      dataSourceId: filter.dataSourceId,
      radius: filter.distance || 0,
    });
  }
  for (const childFilter of filter.children || []) {
    filterMarkers = filterMarkers.concat(getFilterMarkers(childFilter));
  }
  return filterMarkers;
};

const getFilterTurfs = (filter: RecordFilterInput): string[] => {
  let filterTurfs: string[] = [];
  if (filter.turf) {
    filterTurfs.push(filter.turf);
  }
  for (const childFilter of filter.children || []) {
    filterTurfs = filterTurfs.concat(getFilterTurfs(childFilter));
  }
  return filterTurfs;
};

const calculateBounds = (
  polygons: (Polygon | MultiPolygon)[],
): LngLatBoundsLike | null => {
  if (polygons.length === 0) {
    return null;
  }
  const collection: FeatureCollection = {
    type: "FeatureCollection",
    features: polygons.map((geometry) => ({
      type: "Feature",
      geometry,
      properties: null,
    })),
  };
  const [west, south, east, north] = bbox(collection);
  return [
    [west, south],
    [east, north],
  ];
};
