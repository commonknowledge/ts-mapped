import { useMemo } from "react";
import { Layer, Source } from "react-map-gl/mapbox";
import { useVisibleMarkers } from "../hooks/useVisibleMarkers";
import { MARKER_CLIENT_EXCLUDED_KEY } from "./Markers/utils";
import type { ChoroplethLayerConfig } from "./Choropleth/configs";
import type { MarkerFeature } from "@/types";

export const DATA_SOURCE_AREAS_TOP_LAYER_ID = "data-source-areas-top";

const FILL_OPACITY = 0.5;
const HOVER_FILL_OPACITY = 0.7;

/** Mapbox source and layer IDs for a data source drawn as areas */
export const getDataSourceAreasIds = (dataSourceId: string) => {
  const sourceId = `${dataSourceId}-areas`;
  return {
    sourceId,
    fillLayerId: `${sourceId}-fill`,
    lineLayerId: `${sourceId}-line`,
  };
};

/**
 * Empty layer that fixes where area fills sit in the layer stack: area
 * layers are inserted before it, so they stay below markers that are added
 * later, whatever order the data loads in.
 */
export function DataSourceAreasPosition() {
  return (
    <Source
      id={DATA_SOURCE_AREAS_TOP_LAYER_ID}
      type="geojson"
      data={{ type: "FeatureCollection", features: [] }}
    >
      <Layer
        id={DATA_SOURCE_AREAS_TOP_LAYER_ID}
        source={DATA_SOURCE_AREAS_TOP_LAYER_ID}
        type="circle"
      />
    </Source>
  );
}

/**
 * Shades the areas a public map's reference data source was geocoded to,
 * using the same boundary tilesets as the choropleth.
 */
export default function DataSourceAreas({
  dataSourceMarkers,
  layerConfig,
  color,
  hideFilteredMarkers,
  filterTimeRange,
}: {
  dataSourceMarkers: { dataSourceId: string; markers: MarkerFeature[] };
  layerConfig: ChoroplethLayerConfig;
  color: string;
  hideFilteredMarkers: boolean;
  filterTimeRange: { start: number; end: number } | null;
}) {
  const visibleMarkers = useVisibleMarkers({
    dataSourceMarkers,
    hideFilteredMarkers,
    filterTimeRange,
  });

  const areaCodes = useMemo(() => {
    const codes = new Set<string>();
    for (const feature of visibleMarkers.features) {
      const { areaCode, matched } = feature.properties;
      const excluded = feature.properties[MARKER_CLIENT_EXCLUDED_KEY] === true;
      if (areaCode && matched !== false && !excluded) {
        codes.add(areaCode);
      }
    }
    return [...codes];
  }, [visibleMarkers]);

  const { dataSourceId } = dataSourceMarkers;
  const { sourceId, layerId, featureCodeProperty } = layerConfig.mapbox;
  const {
    sourceId: areasSourceId,
    fillLayerId,
    lineLayerId,
  } = getDataSourceAreasIds(dataSourceId);
  const filter = ["in", ["get", featureCodeProperty], ["literal", areaCodes]];

  return (
    <Source
      id={areasSourceId}
      key={`${areasSourceId}-${sourceId}`}
      promoteId={featureCodeProperty}
      type="vector"
      url={`mapbox://${sourceId}`}
    >
      <Layer
        id={fillLayerId}
        beforeId={DATA_SOURCE_AREAS_TOP_LAYER_ID}
        source={areasSourceId}
        source-layer={layerId}
        type="fill"
        filter={filter}
        paint={{
          "fill-color": color,
          "fill-opacity": [
            "case",
            ["boolean", ["feature-state", "hover"], false],
            HOVER_FILL_OPACITY,
            FILL_OPACITY,
          ],
        }}
      />
      <Layer
        id={lineLayerId}
        beforeId={DATA_SOURCE_AREAS_TOP_LAYER_ID}
        source={areasSourceId}
        source-layer={layerId}
        type="line"
        filter={filter}
        paint={{
          "line-color": color,
          "line-width": 1.5,
        }}
        layout={{
          "line-cap": "round",
          "line-join": "round",
        }}
      />
    </Source>
  );
}
