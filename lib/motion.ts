/**
 * True when the visitor's system asks for reduced motion and they have not chosen to play motion on this site.
 * The header offers that choice to anyone whose system setting is on; it is remembered on this device.
 */
export const MOTION_KEY = "orrin-motion";

export function systemReduce(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function calm(): boolean {
  return systemReduce() && !document.documentElement.classList.contains("motion-ok");
}
