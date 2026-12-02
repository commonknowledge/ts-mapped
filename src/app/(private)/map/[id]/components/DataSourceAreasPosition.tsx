import { Layer, Source } from "react-map-gl/mapbox";
import { DATA_SOURCE_AREAS_TOP_LAYER_ID } from "../constants";

/**
 * Empty layer that fixes where area fills sit in the layer stack: area
 * layers are inserted before it, so they stay below markers that are added
 * later, whatever order the data loads in.
 */
export default function DataSourceAreasPosition() {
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
