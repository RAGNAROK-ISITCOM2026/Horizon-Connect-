"use client";
// React access to the shared demo store. Returns the whole immutable snapshot; derive what you need with
// useMemo in the component (a selector returning a new object each call would loop useSyncExternalStore).
import { useSyncExternalStore } from "react";
import type { DemoState } from "@/lib/types";
import { getState, SERVER_STATE, subscribe } from "@/lib/demo/store";

export function useDemo(): DemoState {
  return useSyncExternalStore(subscribe, getState, () => SERVER_STATE);
}

export {
  actOnRoom, cancelWarning, closeRoom, closeSchool, pressKnob, resetDemo, say, setSound, turnKnob, warnRoom, getState,
} from "@/lib/demo/store";
