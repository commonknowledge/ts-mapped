"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { buildDefaultInspectorConfig } from "@/app/(private)/map/[id]/components/InspectorPanel/utils";
import { useDataSources } from "@/hooks/useDataSources";
import { useTRPC } from "@/services/trpc/react";
import { useMapConfig } from "./useMapConfig";
import { useMapId } from "./useMapCore";
import { useMapEditable } from "./useMapEditable";
import { useViewId } from "./useMapViews";
import { useUpdateInspectorConfig } from "./useUpdateInspectorConfig";

/**
 * Add a data source to the current view's inspector, but only if the
 * inspector has not been configured yet (the view has no inspector configs).
 * Called when the user picks a choropleth data source, so they don't have to
 * add the same data source to the inspector by hand.
 */
export function useSeedInspectorConfig() {
  const mapId = useMapId();
  const viewId = useViewId();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const editable = useMapEditable();
  const { mapConfig } = useMapConfig();
  const { getDataSourceById } = useDataSources();
  const updateInspectorConfig = useUpdateInspectorConfig();

  return useCallback(
    async (dataSourceId: string) => {
      if (!editable || !mapId || !viewId || !dataSourceId) return;

      // Marker and member layers are shown in the Markers tab, not the
      // inspector's data tab, so a config for them would be invisible there
      const isMarkerDataSource =
        mapConfig.markerDataSourceIds.includes(dataSourceId) ||
        mapConfig.membersDataSourceId === dataSourceId;
      if (isMarkerDataSource) return;

      // Load the view's configs first (the inspector may not have been
      // opened yet): writing before they load would overwrite them
      let configs;
      try {
        configs = await queryClient.ensureQueryData(
          trpc.mapView.inspectorConfigs.queryOptions({ mapId, viewId }),
        );
      } catch {
        return;
      }
      if (configs.length) return;

      const dataSource = getDataSourceById(dataSourceId);
      updateInspectorConfig((current) => {
        if (current.length) return current;
        return [
          buildDefaultInspectorConfig({
            dataSourceId,
            mapViewId: viewId,
            position: 0,
            dataSource: dataSource ?? undefined,
          }),
        ];
      });
    },
    [
      editable,
      mapId,
      viewId,
      mapConfig,
      queryClient,
      trpc.mapView.inspectorConfigs,
      getDataSourceById,
      updateInspectorConfig,
    ],
  );
}
