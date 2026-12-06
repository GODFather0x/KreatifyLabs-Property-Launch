"use client";

import { useEffect } from "react";
import { scene } from "@/lib/sceneStore";
import { TOWER } from "@/lib/tower";

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/**
 * Turns native scroll into the three things the page reacts to: story progress for the camera and the light,
 * the tone of the interface (day or dusk), and the floor shown on the lift indicator.
 * Scroll itself is never taken over.
 */
export default function Director() {
  useEffect(() => {
    const root = document.documentElement;
    const journey = document.getElementById("journey");
    const homes = document.getElementById("homes");
    const lift = document.getElementById("lift-floor");
    const liftBar = document.getElementById("lift-bar");
    if (!journey || !homes) return;
    let frame = 0;
    let lastFloor = "";

    const read = () => {
      frame = 0;
      const vh = window.innerHeight;
      const j = journey.getBoundingClientRect();
      const h = homes.getBoundingClientRect();
      const progress = clamp(-j.top / Math.max(1, j.height - vh));
      const picker = h.top < vh * 0.55 && h.bottom > vh * 0.25;
      scene.progress = progress;
      scene.mode = picker ? "picker" : "story";
      const after = h.bottom <= vh * 0.6;
      // The scene is the backdrop for the whole story and the picker, and rests once the page moves on.
      scene.active = !after;
      root.dataset.stage = after ? "after" : picker ? "picker" : progress < 0.06 ? "hero" : "story";
      root.classList.toggle("past-hero", window.scrollY > 40);
      const storyFloor = Math.round(1 + clamp((progress - 0.34) / 0.62) * (TOWER.floors - 1));
      const floor = picker ? scene.floor : storyFloor;
      const label = floor <= 1 ? "G" : String(floor);
      if (lift && label !== lastFloor) {
        lift.textContent = label;
        lastFloor = label;
      }
      if (liftBar) liftBar.style.transform = `scaleY(${floor / TOWER.floors})`;
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    window.addEventListener("orrin:url", queue);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      window.removeEventListener("orrin:url", queue);
    };
  }, []);

  return null;
}
