"use client";
// A minimal external store with selector subscriptions. The live stream lands here every 2 s; a component
// re-renders only when the slice it selects changes (by its own equality), so a new snapshot does not
// re-render the whole page — the 24 h chart, the settings drawer and the layout do not move at all.
import { useMemo, useSyncExternalStore } from "react";

export interface Store<T> {
  readonly get: () => T;
  readonly set: (next: T) => void;
  readonly subscribe: (onChange: () => void) => () => void;
}

export function createStore<T>(initial: T): Store<T> {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set: (next) => {
      if (Object.is(next, value)) return;
      value = next;
      listeners.forEach((notify) => notify());
    },
    subscribe: (onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
  };
}

export type Equality<S> = (a: S, b: S) => boolean;

/**
 * A getter that re-selects only when the store value changes, and keeps the previous slice when the new
 * one is equal: useSyncExternalStore then sees the same reference and skips the re-render. Built outside
 * the component (it keeps its cache in a closure, which React's render rules do not allow in a hook body).
 */
function memoSelector<T, S>(store: Store<T>, select: (value: T) => S, isEqual: Equality<S>): () => S {
  let hasValue = false;
  let lastSource: T;
  let lastSelected: S;
  return (): S => {
    const source = store.get();
    if (hasValue && Object.is(source, lastSource)) return lastSelected;
    const next = select(source);
    lastSource = source;
    if (hasValue && isEqual(lastSelected, next)) return lastSelected;
    hasValue = true;
    lastSelected = next;
    return next;
  };
}

/**
 * Selects a slice of a store. `select` and `isEqual` must be stable (module-level functions): they key the
 * memoised getter. The server snapshot is the store's initial value, so hydration always matches.
 */
export function useStoreSelect<T, S>(store: Store<T>, select: (value: T) => S, isEqual: Equality<S> = Object.is): S {
  const getSelected = useMemo(() => memoSelector(store, select, isEqual), [store, select, isEqual]);
  return useSyncExternalStore(store.subscribe, getSelected, getSelected);
}

/** The whole store value (for stores that change rarely: history, selection). */
export function useStore<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}

/** Shallow equality for arrays of primitives (e.g. a row of LED states). */
export function sameArray<V>(a: readonly V[] | null, b: readonly V[] | null): boolean {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  return a.every((v, i) => Object.is(v, b[i]));
}
