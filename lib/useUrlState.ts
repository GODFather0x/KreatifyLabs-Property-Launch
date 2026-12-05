"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { HOME_FLOORS, type BedFilter } from "./tower";

const EVENT = "orrin:url";

function subscribe(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

export interface PickerState {
  floor: number;
  unitId: string | null;
  beds: BedFilter;
  availableOnly: boolean;
}

export const DEFAULT_FLOOR = 18;

function parse(search: string): PickerState {
  const params = new URLSearchParams(search);
  const floor = Number(params.get("floor"));
  const beds = Number(params.get("beds"));
  const unit = params.get("home");
  return {
    floor: HOME_FLOORS.includes(floor) ? floor : DEFAULT_FLOOR,
    unitId: unit && /^\d{3,4}$/.test(unit) ? unit : null,
    beds: beds === 1 || beds === 2 || beds === 3 ? beds : "all",
    availableOnly: params.get("available") === "1",
  };
}

/** Picker state lives in the query string so any floor, filter or home can be linked to. */
export function useUrlState(): [PickerState, (patch: Partial<PickerState>) => void] {
  const search = useSyncExternalStore(
    subscribe,
    () => window.location.search,
    () => "",
  );
  const state = useMemo(() => parse(search), [search]);

  const update = useCallback((patch: Partial<PickerState>) => {
    const next = { ...parse(window.location.search), ...patch };
    const params = new URLSearchParams();
    if (next.floor !== DEFAULT_FLOOR) params.set("floor", String(next.floor));
    if (next.unitId) params.set("home", next.unitId);
    if (next.beds !== "all") params.set("beds", String(next.beds));
    if (next.availableOnly) params.set("available", "1");
    const query = params.toString();
    const url = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
    window.history.replaceState(window.history.state, "", url);
    window.dispatchEvent(new Event(EVENT));
  }, []);

  return [state, update];
}
