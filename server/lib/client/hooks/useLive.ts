"use client";
// Hooks over the live stores. Selectors passed here must be module-level (stable) functions that accept
// null (no snapshot yet): they key the memoised getter, and a component re-renders only when its slice
// changes by `isEqual`.
import type { Snapshot } from "@/lib/contract";
import { connectionStore, snapshotStore, trailStore, type ConnectionState, type TrailSample } from "@/lib/client/live";
import { historyStore, type HistoryState } from "@/lib/client/api";
import { useStore, useStoreSelect, type Equality } from "@/lib/client/store";

export function useSnapshot<S>(select: (snapshot: Snapshot | null) => S, isEqual?: Equality<S>): S {
  return useStoreSelect(snapshotStore, select, isEqual);
}

export const useConnection = (): ConnectionState => useStore(connectionStore);

export const useHistory = (): HistoryState => useStore(historyStore);

const EMPTY_TRAIL: readonly TrailSample[] = [];

/** The last minutes of one PC (re-renders every 2 s while shown: the sparkline is live by design). */
export function useTrail(pcId: string): readonly TrailSample[] {
  return useStore(trailStore).get(pcId) ?? EMPTY_TRAIL;
}
