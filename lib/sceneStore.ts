import type { Unit } from "./tower";

/**
 * Shared, mutable state between the DOM and the WebGL scene.
 * The scene reads it every frame, so it is a plain object, not React state.
 */
export interface SceneState {
  /** 0 at the hero, 1 at the end of the building story. Drives camera and time of day. */
  progress: number;
  mode: "story" | "picker";
  /** True while a section that shows the scene is on screen. Rendering pauses otherwise. */
  active: boolean;
  floor: number;
  units: Unit[];
  selectedId: string | null;
  /** Ids that match the current filters. */
  matching: Set<string>;
  onPickUnit: ((id: string) => void) | null;
}

export const scene: SceneState = {
  progress: 0,
  mode: "story",
  active: true,
  floor: 18,
  units: [],
  selectedId: null,
  matching: new Set(),
  onPickUnit: null,
};

const listeners = new Set<() => void>();
let version = 0;

/** For the few React components that must re-render when picker data changes. */
export function subscribeScene(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function sceneVersion(): number {
  return version;
}

export function touchScene(): void {
  version += 1;
  listeners.forEach((listener) => listener());
}
