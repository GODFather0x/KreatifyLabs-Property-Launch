"use client";

import { useSyncExternalStore } from "react";
import { MOTION_KEY, systemReduce } from "@/lib/motion";

const subscribe = () => () => {};

/**
 * Shown only to visitors whose system asks for reduced motion. They get the calm page by default and can choose
 * to play the moving version here. The choice is theirs, is remembered on this device, and can be switched back.
 */
export default function MotionToggle() {
  const reduce = useSyncExternalStore(subscribe, systemReduce, () => false);
  const on = useSyncExternalStore(
    subscribe,
    () => document.documentElement.classList.contains("motion-ok"),
    () => false,
  );
  if (!reduce) return null;

  const toggle = () => {
    try {
      if (on) localStorage.removeItem(MOTION_KEY);
      else localStorage.setItem(MOTION_KEY, "on");
    } catch {
      /* Private mode: the choice lasts for this page only. */
    }
    window.location.reload();
  };

  return (
    <button type="button" className="btn btn-ghost motion-toggle" aria-pressed={on} onClick={toggle}>
      {on ? "Motion on" : "Play motion"}
    </button>
  );
}
