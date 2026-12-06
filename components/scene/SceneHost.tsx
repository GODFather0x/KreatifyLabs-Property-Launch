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
 * Loads the WebGL scene once the visitor scrolls toward the picker. People who ask for reduced motion or data saving,
 * and browsers without WebGL 2, keep the drawn poster instead.
 */
export default function SceneHost() {
  const [Scene, setScene] = useState<ComponentType | null>(null);

  useEffect(() => {
    if (!canRun3D()) return;
    // Tells the stylesheet a model is on its way, so the phone layout can keep room for it from the start.
    document.documentElement.classList.add("scene-can");
    let cancelled = false;
    const start = () => {
      void import("./TowerScene")
        .then((module) => {
          if (!cancelled) setScene(() => module.default);
        })
        .catch(() => document.documentElement.classList.remove("scene-can"));
    };
    // The model is only seen in the picker, so three.js waits until the visitor is on the way there.
    // A deep link to a floor or home, or a restored scroll position, starts it straight away.
    const near = () => window.scrollY > window.innerHeight * 2 || /[?&](floor|home)=/.test(window.location.search) || window.location.hash === "#homes";
    const onScroll = () => {
      if (!near()) return;
      window.removeEventListener("scroll", onScroll);
      start();
    };
    const idle = () => {
      if (near()) start();
      else window.addEventListener("scroll", onScroll, { passive: true });
    };
    if (document.readyState === "complete") idle();
    else window.addEventListener("load", idle, { once: true });
    return () => {
      cancelled = true;
      window.removeEventListener("load", idle);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return <div className="scene-layer">{Scene ? <Scene /> : null}</div>;
}
