"use client";

import { bbox } from "@turf/turf";
import { useCallback, useMemo } from "react";
import { useIsMobileEffect } from "@/hooks/useIsMobile";
import { MapType } from "@/models/MapView";
import { CONTROL_PANEL_WIDTH } from "../styles";
import { useMapRef } from "./useMapCore";
import { useMapViews } from "./useMapViews";
import { useMarkerQueries } from "./useMarkerQueries";
import { usePlacedMarkersQuery } from "./usePlacedMarkers";
import type { LngLatBoundsLike } from "mapbox-gl";

export function useFitPadding() {
  const isMobile = useIsMobileEffect();
  return useMemo(
    () => ({
      left: isMobile ? 0 : CONTROL_PANEL_WIDTH + 100,
      right: isMobile ? 0 : 100,
      top: isMobile ? 0 : 100,
      bottom: isMobile ? 0 : 100,
    }),
    [isMobile],
  );
}

/**
 * Returns a function that fits the map to every marker (data source markers,
 * matched or not, plus placed markers). Used for the initial map view, and to
 * reset the view when filters are cleared.
 *
 * The function returns false if it couldn't run yet (map or markers still
 * loading), so callers can retry once the data arrives.
 */
export function useFitToAllMarkers() {
  const mapRef = useMapRef();
  const { viewConfig } = useMapViews();
  const markerQueries = useMarkerQueries();
  const { data: placedMarkers = [] } = usePlacedMarkersQuery();
  const padding = useFitPadding();

  return useCallback((): boolean => {
    const map = mapRef?.current;
    if (!map || markerQueries.isFetching) {
      return false;
    }
    // The hex map has a fixed view
    if (viewConfig.mapType === MapType.Hex) {
      return true;
    }

    const placedMarkerFeatures = placedMarkers.map((m) => ({
      type: "Feature" as const,
      geometry: {
        type: "Point" as const,
        coordinates: [m.point.lng, m.point.lat], // [lng, lat]
      },
      properties: {},
    }));
    const dataSourceMarkerFeatures = markerQueries.data.flatMap(
      (d) => d.markers,
    );
    const features = [...placedMarkerFeatures, ...dataSourceMarkerFeatures];
    if (!features.length) {
      return true;
    }

    const [minLng, minLat, maxLng, maxLat] = bbox({
      type: "FeatureCollection",
      features,
    });
    const bounds: LngLatBoundsLike = [
      [minLng, minLat],
      [maxLng, maxLat],
    ];
    map.fitBounds(bounds, { padding, maxZoom: 12, duration: 1000 });
    return true;
  }, [mapRef, markerQueries, placedMarkers, padding, viewConfig.mapType]);
}
