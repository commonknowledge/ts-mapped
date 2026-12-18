import { MapType } from "@/models/MapView";
import mapStyles, { hexMapStyle } from "../styles";
import type { MapViewConfig } from "@/models/MapView";
import type { ExpressionSpecification } from "mapbox-gl";

export const getMapStyle = (viewConfig: MapViewConfig) => {
  if (viewConfig.mapType === MapType.Hex) {
    return hexMapStyle;
  }
  return mapStyles[viewConfig.mapStyleName] || Object.values(mapStyles)[0];
};

/**
 * Fill opacity for areas drawn by MapboxDraw: the area's own opacity
 * (exposed by MapboxDraw as user_opacityPct), else the map's
 */
export const getTurfFillOpacity = (
  defaultOpacityPct: number,
): ExpressionSpecification => [
  "/",
  ["coalesce", ["get", "user_opacityPct"], defaultOpacityPct],
  100,
];
