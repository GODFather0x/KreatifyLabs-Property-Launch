"use client";

import { useEffect, useRef, useState } from "react";
import { TOWER } from "@/lib/tower";

const KEY = "orrin-intro-seen";

function alreadySeen(): boolean {
  try {
    return window.sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * A short opening: the floor counter runs up the building, then a curtain lifts off the film.
 * Shown once per session, never under reduced motion, and it can be skipped at any point.
 */
export default function Intro() {
  const root = useRef<HTMLDivElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (alreadySeen() || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const frame = requestAnimationFrame(() => setShow(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!show) return;
    let cancelled = false;
    let stop: (() => void) | undefined;
    const finish = () => {
      try {
        window.sessionStorage.setItem(KEY, "1");
      } catch {
        /* Private mode: the intro simply plays again next time. */
      }
      if (!cancelled) setShow(false);
    };
    void import("gsap").then(({ gsap }) => {
      if (cancelled || !root.current || !count.current) return;
      const state = { floor: 0 };
      const timeline = gsap.timeline({ onComplete: finish });
      timeline
        .to(state, {
          floor: TOWER.floors,
          duration: 1.25,
          ease: "power2.inOut",
          onUpdate: () => {
            if (count.current) count.current.textContent = String(Math.round(state.floor)).padStart(2, "0");
          },
        })
        .to(root.current, { yPercent: -100, duration: 0.9, ease: "expo.inOut" }, "+=0.1");
      stop = () => timeline.kill();
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [show]);

  if (!show) return null;

  return (
    <div ref={root} className="intro" data-ui>
      <p className="ui text-[length:var(--text-lg)] font-bold tracking-tight">{TOWER.name}</p>
      <p className="intro-count nums" aria-hidden="true">
        <span ref={count}>00</span>
      </p>
      <button
        type="button"
        className="btn btn-ghost"
        onClick={() => {
          try {
            window.sessionStorage.setItem(KEY, "1");
          } catch {
            /* ignore */
          }
          setShow(false);
        }}
      >
        Skip intro
      </button>
    </div>
  );
}
