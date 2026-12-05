"use client";

import { useEffect, useState, type ComponentType } from "react";

function canRun3D(): boolean {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (connection?.saveData || connection?.effectiveType === "2g" || connection?.effectiveType === "slow-2g") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2"));
  } catch {
    return false;
  }
}

/**
 * Loads the WebGL scene after the page is usable. People who ask for reduced motion or data saving,
 * and browsers without WebGL 2, keep the drawn poster instead.
 */
export default function SceneHost() {
  const [Scene, setScene] = useState<ComponentType | null>(null);

  useEffect(() => {
    if (!canRun3D()) return;
    let cancelled = false;
    const start = () => {
      void import("./TowerScene").then((module) => {
        if (!cancelled) setScene(() => module.default);
      });
    };
    const idle = () => {
      if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(start, { timeout: 1500 });
      else setTimeout(start, 300);
    };
    if (document.readyState === "complete") idle();
    else window.addEventListener("load", idle, { once: true });
    return () => {
      cancelled = true;
      window.removeEventListener("load", idle);
    };
  }, []);

  return <div className="scene-layer">{Scene ? <Scene /> : null}</div>;
}
