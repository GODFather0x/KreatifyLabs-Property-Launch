"use client";

import { useEffect, useState, type ComponentType } from "react";
import type { SplitTextProps } from "./SplitText";

const BEATS = [
  {
    floors: "Ground floor",
    title: "It starts at the water",
    body: "A public arcade runs the length of the quay, with a café, a bike workshop and the residents' lobby behind it.",
  },
  {
    floors: "Floors 2 and 3",
    title: "Two floors everyone shares",
    body: "Co-working rooms, a 20 metre pool and a screening room sit in the podium, one lift ride from every front door.",
  },
  {
    floors: "Floors 4 to 30",
    title: "Six homes to a floor",
    body: "One, two and three bedroom homes wrap a single core, so every living room gets a corner or a full window wall.",
  },
  {
    floors: "Floors 31 to 34",
    title: "A garden on the roof",
    body: "Six penthouses sit under a planted sky garden that any resident can book for an evening.",
  },
] as const;

const WAKE_EVENTS = ["scroll", "pointermove", "touchstart", "keydown"] as const;
const HEADING_CLASS = "text-[length:var(--text-2xl)] leading-[1.04]";

/** Four beats of text that ride over one continuous camera move from the quay to the roof. */
export default function Story() {
  const [SplitText, setSplitText] = useState<ComponentType<SplitTextProps> | null>(null);

  /* The text animation code loads on the first sign of interaction, so it never competes with first paint. */
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let cancelled = false;
    const wake = () => {
      WAKE_EVENTS.forEach((name) => window.removeEventListener(name, wake));
      void import("./SplitText").then((split) => {
        if (!cancelled) setSplitText(() => split.default);
      });
    };
    WAKE_EVENTS.forEach((name) => window.addEventListener(name, wake, { passive: true, once: true }));
    return () => {
      cancelled = true;
      WAKE_EVENTS.forEach((name) => window.removeEventListener(name, wake));
    };
  }, []);

  return (
    <div id="building" aria-labelledby="building-title">
      <h2 id="building-title" className="sr-only">
        The building, from the quay up
      </h2>
      <ol className="list-none">
        {BEATS.map((beat) => (
          <li key={beat.title} className="container flex min-h-[115svh] items-end pb-[12svh] md:items-center md:pb-0">
            <div className="beat-card">
              {SplitText ? (
                <SplitText
                  tag="h3"
                  text={beat.title}
                  splitType="words"
                  mask
                  delay={60}
                  duration={1.1}
                  ease="expo.out"
                  textAlign="left"
                  rootMargin="-40px"
                  className={HEADING_CLASS}
                />
              ) : (
                <h3 className={HEADING_CLASS}>{beat.title}</h3>
              )}
              <p className="mt-4 text-muted">{beat.body}</p>
              <p className="ui nums mt-4 text-[length:var(--text-sm)] font-semibold text-accent-text">{beat.floors}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
