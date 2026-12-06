"use client";

import { useCallback, useEffect, useState, type ComponentType } from "react";

function canRun3D(): boolean {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (connection?.saveData || connection?.effectiveType === "2g" || connection?.effectiveType === "slow-2g") return false;
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return false;
    // A software renderer draws this scene far too slowly, so those machines keep the still picture.
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    const software = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer);
    return !software || /[?&]force3d\b/.test(window.location.search);
  } catch {
    return false;
  }
}

/**
 * Loads the WebGL scene once the page has settled. People who ask for reduced motion or data saving,
 * and browsers without WebGL 2, keep the drawn poster instead.
 */
export default function SceneHost() {
  const [Scene, setScene] = useState<ComponentType<{ onGiveUp: () => void }> | null>(null);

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
    // The model is the backdrop from the first screen, so it starts once the page has loaded and gone quiet.
    // A scroll, a deep link to a floor or home, or a restored position starts it straight away.
    let timer = 0;
    let begun = false;
    const begin = () => {
      if (begun) return;
      begun = true;
      window.clearTimeout(timer);
      window.removeEventListener("scroll", begin);
      start();
    };
    const idle = () => {
      if (window.scrollY > 8 || /[?&](floor|home)=/.test(window.location.search) || window.location.hash === "#homes") begin();
      else timer = window.setTimeout(begin, 700);
    };
    window.addEventListener("scroll", begin, { passive: true });
    if (document.readyState === "complete") idle();
    else window.addEventListener("load", idle, { once: true });
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener("load", idle);
      window.removeEventListener("scroll", begin);
    };
  }, []);

  // The scene found this machine too slow: take it away and let the still picture and the drawn floor plan do the job.
  const giveUp = useCallback(() => {
    document.documentElement.classList.remove("scene-can", "scene-on");
    setScene(null);
  }, []);

  return <div className="scene-layer">{Scene ? <Scene onGiveUp={giveUp} /> : null}</div>;
}
