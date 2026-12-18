"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useDataSources } from "@/hooks/useDataSources";
import { useTRPC } from "@/services/trpc/react";
import { buildDefaultInspectorConfig } from "@/utils/inspectorConfig";
import { useMapConfig } from "./useMapConfig";
import { useMapId } from "./useMapCore";
import { useMapEditable } from "./useMapEditable";
import { useViewId } from "./useMapViews";
import { useUpdateInspectorConfig } from "./useUpdateInspectorConfig";
import type { MutationKey, QueryClient } from "@tanstack/react-query";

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
      const loadConfigs = () =>
        queryClient.ensureQueryData(
          trpc.mapView.inspectorConfigs.queryOptions({ mapId, viewId }),
        );
      let configs;
      try {
        configs = await loadConfigs();
      } catch {
        // A view created moments ago may not be on the server yet: wait for
        // view saves in progress to finish, then try once more
        await waitForMutations(queryClient, trpc.map.updateViews.mutationKey());
        try {
          configs = await loadConfigs();
        } catch {
          return;
        }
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
      trpc.map.updateViews,
      getDataSourceById,
      updateInspectorConfig,
    ],
  );
}

const waitForMutations = (
  queryClient: QueryClient,
  mutationKey: MutationKey,
): Promise<void> =>
  new Promise((resolve) => {
    if (!queryClient.isMutating({ mutationKey })) {
      resolve();
      return;
    }
    const unsubscribe = queryClient.getMutationCache().subscribe(() => {
      if (!queryClient.isMutating({ mutationKey })) {
        unsubscribe();
        resolve();
      }
    });
  });
