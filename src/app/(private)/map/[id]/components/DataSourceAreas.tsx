import { useMemo } from "react";
import { Layer, Source } from "react-map-gl/mapbox";
import {
  DATA_SOURCE_AREAS_FILL_OPACITY,
  DATA_SOURCE_AREAS_HOVER_FILL_OPACITY,
  DATA_SOURCE_AREAS_TOP_LAYER_ID,
} from "../constants";
import { getDataSourceAreasIds } from "../utils/dataSourceAreas";
import type { ChoroplethLayerConfig } from "./Choropleth/configs";
import type { VisibleMarkerFeature } from "../hooks/useVisibleMarkers";

/**
 * Shades the areas a public map's reference data source was geocoded to,
 * using the same boundary tilesets as the choropleth.
 */
export default function DataSourceAreas({
  dataSourceId,
  areaMarkers,
  layerConfig,
  color,
}: {
  dataSourceId: string;
  /** The source's visible records by area code (useDataSourceAreaMarkers) */
  areaMarkers: Map<string, VisibleMarkerFeature[]> | undefined;
  layerConfig: ChoroplethLayerConfig;
  color: string;
}) {
  const areaCodes = useMemo(
    () => [...(areaMarkers?.keys() ?? [])],
    [areaMarkers],
  );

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
            DATA_SOURCE_AREAS_HOVER_FILL_OPACITY,
            DATA_SOURCE_AREAS_FILL_OPACITY,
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
