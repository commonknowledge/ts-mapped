import { getDataSourceAreasIds } from "../components/DataSourceAreas";
import type { DataSourceAreaLayer } from "../hooks/useDataSourceAreaLayers";
import type { MapRef } from "react-map-gl/mapbox";

export interface DataSourceAreaHit {
  dataSourceId: string;
  areaCode: string;
  /** For feature state: the area source and its tileset layer */
  sourceId: string;
  sourceLayer: string;
}

/** The top-most data source area under a point, if any */
export const queryDataSourceArea = ({
  map,
  point,
  areaLayers,
}: {
  map: MapRef;
  point: mapboxgl.PointLike;
  areaLayers: Map<string, DataSourceAreaLayer>;
}): DataSourceAreaHit | null => {
  const dataSourceIdByLayerId = new Map<string, string>();
  for (const dataSourceId of areaLayers.keys()) {
    const { fillLayerId } = getDataSourceAreasIds(dataSourceId);
    if (map.getLayer(fillLayerId)) {
      dataSourceIdByLayerId.set(fillLayerId, dataSourceId);
    }
  }
  if (dataSourceIdByLayerId.size === 0) {
    return null;
  }

  // Features come back top-most first
  const [feature] = map.queryRenderedFeatures(point, {
    layers: [...dataSourceIdByLayerId.keys()],
  });
  const dataSourceId = feature?.layer
    ? dataSourceIdByLayerId.get(feature.layer.id)
    : undefined;
  const layerConfig = dataSourceId
    ? areaLayers.get(dataSourceId)?.layerConfig
    : undefined;
  if (!dataSourceId || !layerConfig || feature.id === undefined) {
    return null;
  }

  return {
    dataSourceId,
    areaCode: String(feature.id),
    sourceId: getDataSourceAreasIds(dataSourceId).sourceId,
    sourceLayer: layerConfig.mapbox.layerId,
  };
};
