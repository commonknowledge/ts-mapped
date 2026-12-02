import { useAtom } from "jotai";
import { useEffect, useRef } from "react";
import { useChoropleth } from "@/app/(private)/map/[id]/hooks/useChoropleth";
import {
  hoverAreaAtom,
  hoverMarkerAtom,
  hoverSecondaryAreaAtom,
} from "../atoms/hoverAtoms";
import { getAreaMarkers, queryDataSourceArea } from "../utils/dataSourceAreas";
import { useDataSourceAreaLayers } from "./useDataSourceAreaLayers";
import { getClickedPolygonFeature } from "./useMapClick";
import { useEditAreaMode, usePinDropMode } from "./useMapControls";
import { useMapRef } from "./useMapCore";
import { useMarkerQueries } from "./useMarkerQueries";
import { useSecondaryAreaSetConfig } from "./useSecondaryAreaSet";
import type { DataSourceAreaHit } from "../utils/dataSourceAreas";
import type MapboxDraw from "@mapbox/mapbox-gl-draw";

export function useMapHoverEffect({
  markerLayers,
  draw,
  ready,
}: {
  markerLayers: string[];
  draw: MapboxDraw | null;
  ready: boolean;
}) {
  const mapRef = useMapRef();
  const { choroplethLayerConfig } = useChoropleth();
  const secondaryAreaSetConfig = useSecondaryAreaSetConfig();
  const dataSourceAreaLayers = useDataSourceAreaLayers();
  const markerQueries = useMarkerQueries();
  const {
    areaSetCode,
    mapbox: { sourceId, layerId, featureNameProperty },
  } = choroplethLayerConfig;
  const interactionSourceId = `${sourceId}-interaction`;

  const [, setHoverArea] = useHoverArea();
  const [, setHoverSecondaryArea] = useHoverSecondaryArea();
  const [, setHoverMarker] = useHoverMarker();
  const pinDropMode = usePinDropMode();
  const editAreaMode = useEditAreaMode();

  // Use refs to avoid recreating event listeners when modes change
  const pinDropModeRef = useRef(pinDropMode);
  const editAreaModeRef = useRef(editAreaMode);

  useEffect(() => {
    pinDropModeRef.current = pinDropMode;
    editAreaModeRef.current = editAreaMode;
  }, [pinDropMode, editAreaMode]);

  /* Set cursor to pointer and darken fill on hover over choropleth areas */
  useEffect(() => {
    if (!mapRef?.current || !ready) {
      return;
    }

    const map = mapRef.current;
    const fillLayerId = `${sourceId}-fill`;
    const lineLayerId = `${sourceId}-line`;
    const prevPointer = { cursor: "" };
    let hoveredFeatureId: string | number | undefined;
    let hoveredSecondaryFeatureId: string | number | undefined;
    let hoveredDataSourceArea: DataSourceAreaHit | null = null;

    const clearAreaHover = () => {
      if (hoveredFeatureId !== undefined) {
        map.setFeatureState(
          {
            source: interactionSourceId,
            sourceLayer: layerId,
            id: hoveredFeatureId,
          },
          { hover: false },
        );
        setHoverArea(null);
        hoveredFeatureId = undefined;
      }
    };

    const clearDataSourceAreaHover = () => {
      if (!hoveredDataSourceArea) {
        return;
      }
      const { sourceId, sourceLayer, areaCode } = hoveredDataSourceArea;
      hoveredDataSourceArea = null;
      if (!map.getSource(sourceId)) {
        return;
      }
      map.setFeatureState(
        { source: sourceId, sourceLayer, id: areaCode },
        { hover: false },
      );
    };

    // Public map reference data drawn as areas (DataSourceAreas)
    const handleHoverDataSourceArea = (e: mapboxgl.MapMouseEvent): boolean => {
      const hit = queryDataSourceArea({
        map,
        point: e.point,
        areaLayers: dataSourceAreaLayers,
      });
      if (!hit) {
        clearDataSourceAreaHover();
        return false;
      }

      const sameSource = hoveredDataSourceArea?.sourceId === hit.sourceId;
      const sameArea = hoveredDataSourceArea?.areaCode === hit.areaCode;
      if (!sameSource || !sameArea) {
        clearDataSourceAreaHover();
        map.setFeatureState(
          {
            source: hit.sourceId,
            sourceLayer: hit.sourceLayer,
            id: hit.areaCode,
          },
          { hover: true },
        );
        hoveredDataSourceArea = hit;
      }

      // Popover listing the area's records, as for a marker
      const markers =
        markerQueries?.data.find((dsm) => dsm.dataSourceId === hit.dataSourceId)
          ?.markers ?? [];
      const items = getAreaMarkers({ markers, areaCode: hit.areaCode }).map(
        (marker) => ({
          name: marker.properties.name,
          date: marker.properties.date,
        }),
      );
      setHoverMarker(
        items.length
          ? { coordinates: [e.lngLat.lng, e.lngLat.lat], items }
          : null,
      );

      if (map.getCanvas().style.cursor !== "pointer") {
        prevPointer.cursor = map.getCanvas().style.cursor || "";
      }
      map.getCanvas().style.cursor = "pointer";
      return true;
    };

    const onMouseMove = (e: mapboxgl.MapMouseEvent) => {
      if (pinDropModeRef.current || editAreaModeRef.current) {
        // In draw/pin modes, ignore hover effects and keep crosshair
        map.getCanvas().style.cursor = "crosshair";
        clearAreaHover();
        clearDataSourceAreaHover();
        setHoverMarker(null);
        clearSecondaryAreaHover();
        return;
      } else {
        map.getCanvas().style.cursor = prevPointer.cursor;
      }

      handleHoverSecondaryArea(e);

      if (handleHoverMarker(e)) {
        clearAreaHover();
        clearDataSourceAreaHover();
        return;
      }

      if (handleHoverDataSourceArea(e)) {
        clearAreaHover();
        return;
      }

      if (handleHoverArea(e)) {
        return;
      }

      if (handleHoverTurf(e)) {
        clearAreaHover();
        return;
      }

      // Clear area hover if mouse is not over any feature
      clearAreaHover();
    };

    const onMouseLeave = () => {
      clearAreaHover();
      clearDataSourceAreaHover();
      setHoverMarker(null);
      clearSecondaryAreaHover();
      if (pinDropModeRef.current || editAreaModeRef.current) {
        map.getCanvas().style.cursor = "crosshair";
      } else {
        map.getCanvas().style.cursor = prevPointer.cursor;
      }
    };

    // Reset cursor when exiting pin/edit modes
    if (!(pinDropModeRef.current || editAreaModeRef.current)) {
      map.getCanvas().style.cursor = prevPointer.cursor;
    }

    const handleHoverMarker = (e: mapboxgl.MapMouseEvent): boolean => {
      const map = mapRef?.current;

      if (!map) {
        return false;
      }

      const features = map.queryRenderedFeatures(e.point, {
        // Filter out layers that aren't ready
        layers: markerLayers.filter((layer) => map.getLayer(layer)),
      });

      if (features?.length) {
        const feature = features[0];
        if (!feature?.properties?.cluster) {
          const properties = feature.properties || {};
          setHoverMarker({
            coordinates: [e.lngLat.lng, e.lngLat.lat],
            items: [
              {
                name: String(properties.name),
                date: properties.date ? String(properties.date) : undefined,
              },
            ],
          });
          if (map.getCanvas().style.cursor !== "pointer") {
            prevPointer.cursor = map.getCanvas().style.cursor || "";
          }
          map.getCanvas().style.cursor = "pointer";
          return true;
        }
      }

      setHoverMarker(null);
      if (map.getCanvas().style.cursor === "pointer") {
        map.getCanvas().style.cursor = prevPointer.cursor;
      }
      return false;
    };

    const handleHoverTurf = (e: mapboxgl.MapMouseEvent): boolean => {
      if (draw) {
        const polygonFeature = getClickedPolygonFeature(draw, e);
        if (polygonFeature) {
          return true;
        }
      }
      return false;
    };

    const clearSecondaryAreaHover = () => {
      if (hoveredSecondaryFeatureId !== undefined) {
        setHoverSecondaryArea(null);
        hoveredSecondaryFeatureId = undefined;
      }
    };

    const handleHoverSecondaryArea = (e: mapboxgl.MapMouseEvent): void => {
      if (secondaryAreaSetConfig) {
        const secondaryFillLayerId = `${secondaryAreaSetConfig.mapbox.sourceId}-secondary-fill`;
        const secondaryLineLayerId = `${secondaryAreaSetConfig.mapbox.sourceId}-secondary-line`;
        const secondaryFeatures = map.queryRenderedFeatures(e.point, {
          layers: [secondaryFillLayerId, secondaryLineLayerId].filter((l) =>
            map.getLayer(l),
          ),
        });
        const secondaryFeature = secondaryFeatures.length
          ? secondaryFeatures[0]
          : null;
        if (secondaryFeature?.id !== undefined) {
          if (hoveredSecondaryFeatureId !== secondaryFeature.id) {
            hoveredSecondaryFeatureId = secondaryFeature.id;
            setHoverSecondaryArea({
              coordinates: [e.lngLat.lng, e.lngLat.lat],
              areaSetCode: secondaryAreaSetConfig.areaSetCode,
              code: String(secondaryFeature.id),
              name: String(
                secondaryFeature.properties?.[
                  secondaryAreaSetConfig.mapbox.featureNameProperty
                ] || secondaryFeature.id,
              ),
            });
          }
        } else {
          clearSecondaryAreaHover();
        }
      } else {
        clearSecondaryAreaHover();
      }
    };

    const handleHoverArea = (e: mapboxgl.MapMouseEvent): boolean => {
      if (!map.getLayer(fillLayerId) && !map.getLayer(lineLayerId)) {
        return false;
      }

      const features = map.queryRenderedFeatures(e.point, {
        layers: [fillLayerId, lineLayerId].filter((l) => map.getLayer(l)),
      });

      if (features?.length) {
        const feature = features[0];

        if (feature.id !== undefined) {
          // Only update if the feature has changed to reduce unnecessary state updates
          if (hoveredFeatureId !== feature.id) {
            // Remove hover state from previous feature
            if (hoveredFeatureId !== undefined) {
              map.setFeatureState(
                {
                  source: interactionSourceId,
                  sourceLayer: layerId,
                  id: hoveredFeatureId,
                },
                { hover: false },
              );
            }

            // Set hover state on new feature
            hoveredFeatureId = feature.id;
            map.setFeatureState(
              {
                source: interactionSourceId,
                sourceLayer: layerId,
                id: hoveredFeatureId,
              },
              { hover: true },
            );
            setHoverArea({
              coordinates: [e.lngLat.lng, e.lngLat.lat],
              areaSetCode,
              code: String(feature.id),
              name: String(
                feature.properties?.[featureNameProperty] || feature.id,
              ),
            });
          }
        }

        if (map.getCanvas().style.cursor !== "pointer") {
          prevPointer.cursor = map.getCanvas().style.cursor || "";
        }
        map.getCanvas().style.cursor = "pointer";
        return true;
      }

      if (hoveredFeatureId !== undefined) {
        map.setFeatureState(
          {
            source: interactionSourceId,
            sourceLayer: layerId,
            id: hoveredFeatureId,
          },
          { hover: false },
        );
        hoveredFeatureId = undefined;
        setHoverArea(null);
      }

      if (
        map.getCanvas().style.cursor === "pointer" ||
        map.getCanvas().style.cursor === "copy"
      ) {
        map.getCanvas().style.cursor = prevPointer.cursor;
      }

      return false;
    };

    map.on("mousemove", onMouseMove);
    map.on("mouseout", onMouseLeave);

    return () => {
      // Clean up hover state on unmount
      if (
        hoveredFeatureId !== undefined &&
        map.getSource(interactionSourceId)
      ) {
        try {
          map.setFeatureState(
            {
              source: interactionSourceId,
              sourceLayer: layerId,
              id: hoveredFeatureId,
            },
            { hover: false },
          );
        } catch {
          // Ignore error clearing feature state
        }
      }

      try {
        clearDataSourceAreaHover();
      } catch {
        // Ignore error clearing feature state
      }

      map.off("mousemove", onMouseMove);
      map.off("mouseout", onMouseLeave);
    };
  }, [
    mapRef,
    sourceId,
    layerId,
    markerLayers,
    setHoverMarker,
    draw,
    ready,
    setHoverArea,
    featureNameProperty,
    areaSetCode,
    interactionSourceId,
    secondaryAreaSetConfig,
    setHoverSecondaryArea,
    dataSourceAreaLayers,
    markerQueries,
  ]);
}

export function useHoverArea() {
  return useAtom(hoverAreaAtom);
}

export function useHoverSecondaryArea() {
  return useAtom(hoverSecondaryAreaAtom);
}

export function useHoverMarker() {
  return useAtom(hoverMarkerAtom);
}
