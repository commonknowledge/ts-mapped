"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef } from "react";
import { toast } from "sonner";
import { useTRPC } from "@/services/trpc/react";
import { useDebouncedCallback } from "./useDebouncedCallback";
import { useMapId } from "./useMapCore";
import { useSetDirtyViewIds, useViewId } from "./useMapViews";
import type { RouterOutputs } from "@/services/trpc/react";

export type InspectorConfig =
  RouterOutputs["mapView"]["inspectorConfigs"][number];

interface SaveTarget {
  mapId: string;
  viewId: string;
}

export function useUpdateInspectorConfig() {
  const mapId = useMapId();
  const viewId = useViewId();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const setDirtyViewIds = useSetDirtyViewIds();

  // The view with a save waiting on the debounce. Each save carries the view
  // it was made for, so switching view before the save runs can't send the
  // new view's configs in its place.
  const pendingSaveRef = useRef<SaveTarget | null>(null);

  const { mutate: mutateRaw } = useMutation(
    trpc.mapView.updateInspectorConfigs.mutationOptions({
      onMutate: async (variables) => {
        const queryKey = trpc.mapView.inspectorConfigs.queryKey({
          mapId: variables.mapId,
          viewId: variables.viewId,
        });
        await queryClient.cancelQueries({ queryKey });
        const prev = queryClient.getQueryData(queryKey);
        return { prev };
      },
      onError: (_err, variables, context) => {
        if (context?.prev !== undefined) {
          queryClient.setQueryData(
            trpc.mapView.inspectorConfigs.queryKey({
              mapId: variables.mapId,
              viewId: variables.viewId,
            }),
            context.prev,
          );
        }
        toast.error("Failed to update inspector configuration");
      },
      onSuccess: (_data, variables) => {
        setDirtyViewIds((ids) => ids.filter((id) => id !== variables.viewId));
      },
    }),
  );

  const save = useCallback(
    (target: SaveTarget) => {
      const configs = queryClient.getQueryData(
        trpc.mapView.inspectorConfigs.queryKey(target),
      );
      if (!configs) return;
      mutateRaw({ ...target, configs });
    },
    [queryClient, trpc.mapView.inspectorConfigs, mutateRaw],
  );

  const debouncedSave = useDebouncedCallback((target: SaveTarget) => {
    pendingSaveRef.current = null;
    save(target);
  }, 600);

  return useCallback(
    (updater: (current: InspectorConfig[]) => InspectorConfig[]) => {
      if (!mapId || !viewId) return;

      setDirtyViewIds((ids) =>
        ids.includes(viewId) ? ids : ids.concat([viewId]),
      );

      queryClient.setQueryData(
        trpc.mapView.inspectorConfigs.queryKey({ mapId, viewId }),
        (old: InspectorConfig[] | undefined) => updater(old ?? []),
      );

      // The debounce keeps only the latest call, so send a save waiting
      // for a different view now rather than dropping it
      const pendingSave = pendingSaveRef.current;
      if (pendingSave && pendingSave.viewId !== viewId) {
        save(pendingSave);
      }
      pendingSaveRef.current = { mapId, viewId };
      debouncedSave({ mapId, viewId });
    },
    [
      mapId,
      viewId,
      setDirtyViewIds,
      queryClient,
      trpc.mapView.inspectorConfigs,
      save,
      debouncedSave,
    ],
  );
}
