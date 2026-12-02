"use client";

import { memo, useCallback, useEffect, useMemo, useRef } from "react";

import { useDataSourceAreaLayers } from "@/app/(private)/map/[id]/hooks/useDataSourceAreaLayers";
import { useInspectorState } from "@/app/(private)/map/[id]/hooks/useInspectorState";
import { useMapRef } from "@/app/(private)/map/[id]/hooks/useMapCore";
import { cn } from "@/shadcn/utils";
import { formatRecordDate, getListingSort } from "@/utils/dataRecord";
import { LISTING_AREA_ZOOM, LISTING_POINT_ZOOM } from "../const";
import { PAST_EVENTS_FILTER_KEY } from "../dateFilters";
import {
  useFilteredRecords,
  usePublicDateFilter,
} from "../hooks/usePublicFilters";
import { usePublicMapValue, useSearchLocation } from "../hooks/usePublicMap";
import {
  buildPublicMapName,
  groupRecords,
  sortRecordsForListing,
} from "../utils";
import type { RecordGroup } from "../utils";
import type { PublicMapColorScheme } from "@/app/(private)/map/[id]/styles";
import type { SelectedRecord } from "@/app/(private)/map/[id]/types/inspector";
import type { PublicMapDataSourceConfig } from "@/models/PublicMap";
import type { RouterOutputs } from "@/services/trpc/react";
import type { RefObject } from "react";
import type { MapRef } from "react-map-gl/mapbox";

interface DataRecordsListProps {
  dataRecordsQuery: {
    data: RouterOutputs["dataSource"]["byIdWithRecords"] | undefined;
    isPending: boolean;
  };
  colorScheme: PublicMapColorScheme;
}

export default function DataRecordsList({
  dataRecordsQuery,
  colorScheme,
}: DataRecordsListProps) {
  const publicMap = usePublicMapValue();
  const { setSelectedRecords, focusedRecord } = useInspectorState();
  const mapRef = useMapRef();
  const filteredRecords = useFilteredRecords();
  const publicDateFilter = usePublicDateFilter();
  const searchLocation = useSearchLocation();
  const areaLayers = useDataSourceAreaLayers();
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (focusedRecord) {
      const item = listRef.current?.querySelector<HTMLLIElement>(
        `li[data-id~="${focusedRecord.id}"]`,
      );
      item?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [focusedRecord]);

  const dataSourceConfig = publicMap?.dataSourceConfigs.find(
    (dsc) => dsc.dataSourceId === dataRecordsQuery.data?.id,
  );

  const dataSourceId = dataRecordsQuery.data?.id;
  // Zoom to suit how the source is actually drawn: areas fall back to
  // markers on the hex map or without a boundary tileset
  const drawnAsAreas = Boolean(dataSourceId && areaLayers.has(dataSourceId));
  const showingPastEvents = Boolean(
    dataSourceId && publicDateFilter[dataSourceId] === PAST_EVENTS_FILTER_KEY,
  );

  const recordGroups = useMemo(() => {
    // While a location search is active, keep the server's distance order
    // (nearest first). Otherwise apply the configured name/date sort, most
    // recent first while browsing past events.
    const sortedRecords = searchLocation
      ? filteredRecords
      : sortRecordsForListing({
          records: filteredRecords,
          dataSource: dataRecordsQuery.data,
          dataSourceConfig,
          sortDirectionOverride: showingPastEvents ? "desc" : undefined,
        });
    return groupRecords(dataSourceConfig, sortedRecords);
  }, [
    dataRecordsQuery.data,
    dataSourceConfig,
    filteredRecords,
    searchLocation,
    showingPastEvents,
  ]);

  if (!recordGroups?.length) {
    return <></>;
  }

  return (
    <ul className="flex flex-col" ref={listRef}>
      {recordGroups.map((recordGroup) => {
        const isSelected = recordGroup.children.some(
          (c) => c.id === focusedRecord?.id,
        );

        // Separate with spaces so the above selector for scrolling is more efficient
        const id = recordGroup.children.map((c) => c.id).join(" ");

        return (
          <RecordGroupItem
            key={id}
            colorScheme={colorScheme}
            dataSource={dataRecordsQuery.data}
            dataSourceConfig={dataSourceConfig}
            drawnAsAreas={drawnAsAreas}
            id={id}
            isSelected={isSelected}
            mapRef={mapRef}
            recordGroup={recordGroup}
            setSelectedRecords={setSelectedRecords}
          />
        );
      })}
    </ul>
  );
}

// memo(...) ensures that the function is only re-run when the props change
const RecordGroupItem = memo(function RecordGroupItem({
  colorScheme,
  dataSource,
  dataSourceConfig,
  drawnAsAreas,
  id,
  isSelected,
  mapRef,
  recordGroup,
  setSelectedRecords,
}: {
  colorScheme: PublicMapColorScheme;
  dataSource: RouterOutputs["dataSource"]["byIdWithRecords"] | undefined;
  dataSourceConfig: PublicMapDataSourceConfig | undefined;
  drawnAsAreas: boolean;
  id: string;
  isSelected: boolean;
  mapRef: RefObject<MapRef | null> | null;
  recordGroup: RecordGroup;
  setSelectedRecords: (records: SelectedRecord[]) => void;
}) {
  const getDescription = (record: { json: Record<string, unknown> }) => {
    const descriptionColumn = dataSourceConfig?.descriptionColumn;
    return descriptionColumn && Boolean(record.json[descriptionColumn])
      ? `${record.json[descriptionColumn]}`
      : "";
  };

  // Show first non-empty description
  const descriptions = recordGroup.children.map((c) => getDescription(c));
  const description = descriptions.find(Boolean);
  const baseDescription =
    description && description !== recordGroup.name ? description : "";

  // When the listing is sorted by date, prepend the parsed + formatted record
  // date (of the group's leading record) to the description automatically.
  const { sortBy } = getListingSort({ dataSource, dataSourceConfig });
  const dateText =
    sortBy === "date" && recordGroup.children[0]
      ? formatRecordDate({
          dataSource,
          dataRecord: recordGroup.children[0],
          dataSourceConfig,
        })
      : "";
  const displayDescription = [dateText, baseDescription]
    .filter(Boolean)
    .join(" · ");

  const handleRecordClick = useCallback(
    (recordGroup: RecordGroup) => {
      if (!isSelected) {
        setSelectedRecords(
          recordGroup.children.map((c) => ({
            id: c.id,
            dataSourceId: c.dataSourceId,
            name: buildPublicMapName(dataSourceConfig, c),
            geocodePoint: c.geocodePoint,
          })),
        );
      }

      if (recordGroup.geocodePoint) {
        mapRef?.current?.flyTo({
          center: recordGroup.geocodePoint,
          zoom: drawnAsAreas ? LISTING_AREA_ZOOM : LISTING_POINT_ZOOM,
        });
      }
    },
    [dataSourceConfig, drawnAsAreas, isSelected, mapRef, setSelectedRecords],
  );

  return (
    <li
      className={cn(
        "rounded transition-all duration-200",
        isSelected ? "" : "hover:bg-accent",
      )}
      data-id={id}
      style={
        isSelected ? { backgroundColor: colorScheme.primaryMuted } : undefined
      }
    >
      {/* Main record item */}
      <button
        type="button"
        onClick={() => handleRecordClick(recordGroup)}
        className="py-3 px-4 flex flex-col gap-[2px] w-full / text-left cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <div
            className="w-2.5 h-2.5 rounded-full"
            style={{ backgroundColor: colorScheme.primary }}
          />
          <span className="font-medium flex-1">{recordGroup.name}</span>
        </div>
        {displayDescription && (
          <span className="text-sm ml-[1.1rem]">{displayDescription}</span>
        )}
      </button>
    </li>
  );
});
