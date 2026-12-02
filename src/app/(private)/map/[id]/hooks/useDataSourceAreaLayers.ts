import { useMemo } from "react";
import { useDataSources } from "@/hooks/useDataSources";
import { getPublicMapAreaSetCode } from "@/utils/dataSource";
import { getSecondaryAreaSetConfig } from "../components/Choropleth/configs";
import {
  useColorScheme,
  usePublicDataSourceIds,
} from "../publish/hooks/usePublicMap";
import { publicMapColorSchemes } from "../styles";
import { isPublicMapLayout } from "../utils/mapRoute";
import { useMapRoute } from "./useMapCore";
import { useMapViews } from "./useMapViews";
import type { ChoroplethLayerConfig } from "../components/Choropleth/configs";

export interface DataSourceAreaLayer {
  layerConfig: ChoroplethLayerConfig;
  color: string;
}

/**
 * The public map data sources drawn as shaded areas instead of markers,
 * keyed by data source ID. Empty outside the public map layout.
 *
 * Area sources alternate between the colour scheme's primary and secondary
 * colours, in the order they appear on the public map. A source whose area
 * set has no boundary tileset (or on the hex map) is left out, so it falls
 * back to markers.
 */
export function useDataSourceAreaLayers(): Map<string, DataSourceAreaLayer> {
  const publicMapLayout = isPublicMapLayout(useMapRoute());
  const publicDataSourceIds = usePublicDataSourceIds();
  const { getDataSourceById } = useDataSources();
  const { viewConfig } = useMapViews();
  const colorScheme = useColorScheme();

  return useMemo(() => {
    const layers = new Map<string, DataSourceAreaLayer>();
    if (!publicMapLayout) {
      return layers;
    }
    const colors =
      publicMapColorSchemes[colorScheme] || publicMapColorSchemes.red;
    for (const dataSourceId of publicDataSourceIds) {
      const dataSource = getDataSourceById(dataSourceId);
      if (!dataSource) {
        continue;
      }
      const layerConfig = getSecondaryAreaSetConfig({
        areaSetCode: getPublicMapAreaSetCode(dataSource),
        mapType: viewConfig.mapType,
      });
      if (!layerConfig) {
        continue;
      }
      const color = layers.size % 2 === 0 ? colors.primary : colors.secondary;
      layers.set(dataSourceId, { layerConfig, color });
    }
    return layers;
  }, [
    publicMapLayout,
    publicDataSourceIds,
    getDataSourceById,
    viewConfig.mapType,
    colorScheme,
  ]);
}
