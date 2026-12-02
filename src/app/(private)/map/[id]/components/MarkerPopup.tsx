import { Popup } from "react-map-gl/mapbox";
import { HOVER_POPUP_MAX_ITEMS } from "../constants";
import { useHoverMarker } from "../hooks/useMapHover";
import type { HoverMarkerItem } from "../atoms/hoverAtoms";

export default function MarkerPopup() {
  const [hoverMarker] = useHoverMarker();

  if (!hoverMarker) {
    return null;
  }

  return <WrappedMarkerPopup {...hoverMarker} />;
}

function WrappedMarkerPopup({
  coordinates,
  items,
}: {
  coordinates: [number, number];
  items: HoverMarkerItem[];
}) {
  const shownItems = items.slice(0, HOVER_POPUP_MAX_ITEMS);
  const moreCount = items.length - shownItems.length;

  return (
    <Popup
      longitude={coordinates[0]}
      latitude={coordinates[1]}
      closeButton={false}
    >
      <div className="flex flex-col gap-1">
        {shownItems.map((item, index) => (
          <div key={index}>
            <p className="font-sans font-semibold text-sm">{item.name}</p>
            {item.date && (
              <p className="font-sans text-xs text-muted-foreground">
                {item.date}
              </p>
            )}
          </div>
        ))}
        {moreCount > 0 && (
          <p className="font-sans text-xs text-muted-foreground">
            and {moreCount} more
          </p>
        )}
      </div>
    </Popup>
  );
}
