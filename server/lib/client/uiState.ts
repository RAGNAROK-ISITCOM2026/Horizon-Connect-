"use client";
// Page-wide UI state shared by panels that are not parent and child: the PC chosen on the map (read by the
// detail panel) and whether the settings drawer is open (opened by the top bar). Stores, not context, so a
// click re-renders only the components that read it.
import { createStore } from "@/lib/client/store";

export const selectedPcStore = createStore<string | null>(null);
export const settingsOpenStore = createStore<boolean>(false);

/** Selecting the selected PC again deselects it (the map's click toggles). */
export function togglePc(pcId: string): void {
  selectedPcStore.set(selectedPcStore.get() === pcId ? null : pcId);
}
