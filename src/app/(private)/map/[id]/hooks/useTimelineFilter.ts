"use client";

import { useAtom } from "jotai";
import { useCallback } from "react";
import { useDataSources } from "@/hooks/useDataSources";
import { timelinePlaybackRangeAtom } from "../atoms/markerAtoms";
import { useMapViews } from "./useMapViews";

export interface TimelineRange {
  start: number;
  end: number;
}

/**
 * The timeline filter is part of the view config, so each view keeps its
 * own range (like table filters), saved with the view. During playback a
 * transient range overrides it, committed to the view only when playback
 * stops — manual changes outside playback save as normal.
 */
export function useTimelineFilter(): {
  /** Inclusive month-key range to filter markers to, or null when the
   *  view shows all time. Reflects playback while it is running. */
  activeRange: TimelineRange | null;
  /** Set (or clear) the saved filter on the view. */
  setTimelineFilter: (range: TimelineRange | null) => void;
  playbackRange: TimelineRange | null;
  setPlaybackRange: (range: TimelineRange | null) => void;
} {
  const { viewConfig, updateViewConfig } = useMapViews();
  const [playbackRange, setPlaybackRange] = useAtom(timelinePlaybackRangeAtom);
  return {
    activeRange: playbackRange ?? viewConfig.timelineFilter ?? null,
    setTimelineFilter: (range) =>
      updateViewConfig({ timelineFilter: range ?? undefined }),
    playbackRange,
    setPlaybackRange,
  };
}

/**
 * The timeline range to filter a data source's markers to. The timeline
 * filter only applies to sources with a date column, matching the markers
 * API.
 */
export function useTimelineFilterRange() {
  const { activeRange } = useTimelineFilter();
  const { getDataSourceById } = useDataSources();
  return useCallback(
    (dataSourceId: string) => {
      const columnRoles = getDataSourceById(dataSourceId)?.columnRoles;
      return columnRoles?.dateColumn ? activeRange : null;
    },
    [activeRange, getDataSourceById],
  );
}
