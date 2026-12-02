export const TRANS_FRIENDLY_HOST = "trans-friendly-gp.mapped.tools";

// Zoom when a listing is clicked: close in on a point, or far enough out to
// see the whole area for reference data drawn as areas. Clicking an area on
// the map also zooms in to at least LISTING_AREA_ZOOM.
export const LISTING_POINT_ZOOM = 14;
export const LISTING_AREA_ZOOM = 9;

export const ALLOWED_FILTERS = [
  {
    name: "Referral to a GIC",
    label: "Referral to a GIC",
  },
  {
    name: "HRT with Recommendation",
    label: "HRT with recommendation",
  },
  {
    name: "HRT without recommendation",
    label: "HRT without recommendation",
  },
  {
    name: "Injections",
  },
  {
    name: "Blood Tests for self-medication",
    label: "Blood tests for self medication",
  },
  {
    name: "Non-binary identity accepted",
  },
  {
    name: "Shared Care Agreement",
    label: "Shared care agreement",
  },
  {
    name: "Shared Care Agreement Details",
    label: "Shared care agreement with",
  },
];
