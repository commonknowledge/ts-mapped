import * as turf from "@turf/turf";
import { useMemo } from "react";
import { Layer, Source } from "react-map-gl/mapbox";
import { FOCUS_MASK_COLOR, FOCUS_MASK_OPACITY } from "@/constants";
import { MapType } from "@/models/MapView";
import { parseTurfPolygon } from "@/models/Turf";
import { useMapViews } from "../hooks/useMapViews";
import { useTurfsQuery } from "../hooks/useTurfsQuery";

const FOCUS_MASK_SOURCE_ID = "focus-area-mask";

/**
 * Fades out everything outside the view's focus area, so the area's
 * choropleth stands out. Drawn over the choropleth and its boundaries,
 * under the area outlines.
 */
export default function FocusAreaMask() {
  const { viewConfig } = useMapViews();
  const { data: turfs = [] } = useTurfsQuery();

  const focusTurf = turfs.find((t) => t.id === viewConfig.focusTurfId);

  // The world with the focus area cut out of it
  const mask = useMemo(() => {
    if (!focusTurf) {
      return null;
    }
    return turf.mask(parseTurfPolygon(focusTurf.polygon));
  }, [focusTurf]);

  const isHex = viewConfig.mapType === MapType.Hex;
  if (!mask || isHex) {
    return null;
  }

  return (
    <Source id={FOCUS_MASK_SOURCE_ID} type="geojson" data={mask}>
      <Layer
        id={`${FOCUS_MASK_SOURCE_ID}-fill`}
        beforeId="choropleth-top-mask"
        type="fill"
        paint={{
          "fill-color": FOCUS_MASK_COLOR,
          "fill-opacity": FOCUS_MASK_OPACITY,
        }}
      />
    </Source>
  );
}
