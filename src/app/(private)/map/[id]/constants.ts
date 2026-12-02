export { PARTY_COLORS } from "@/constants/colors";

export const DEFAULT_FILL_COLOR = "rgba(0, 0, 0, 0)";

// Most records listed in a hover popover (e.g. a public map area with several
// records); the rest are summarised as "and N more"
export const HOVER_POPUP_MAX_ITEMS = 5;

// Empty layer that public map data source areas are inserted before, so they
// stay below markers (DataSourceAreasPosition)
export const DATA_SOURCE_AREAS_TOP_LAYER_ID = "data-source-areas-top";

// Fill opacity of public map data source areas, and of the hovered one
export const DATA_SOURCE_AREAS_FILL_OPACITY = 0.5;
export const DATA_SOURCE_AREAS_HOVER_FILL_OPACITY = 0.7;
