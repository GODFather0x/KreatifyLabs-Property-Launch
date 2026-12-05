"use client";

import { useEffect, useState, type ComponentType } from "react";
import type { SplitTextProps } from "./SplitText";

const WAKE_EVENTS = ["scroll", "pointermove", "touchstart", "keydown"] as const;

interface Props {
  id?: string;
  text: string;
  className: string;
}

/**
 * A section heading whose words rise out of a mask when it scrolls into view (React Bits SplitText on GSAP).
 * The plain heading is what the server sends; the animation code loads on the first sign of interaction.
 */
export default function RevealHeading({ id, text, className }: Props) {
  const [SplitText, setSplitText] = useState<ComponentType<SplitTextProps> | null>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let cancelled = false;
    const wake = () => {
      WAKE_EVENTS.forEach((name) => window.removeEventListener(name, wake));
      void import("./SplitText").then((module) => {
        if (!cancelled) setSplitText(() => module.default);
      });
    };
    WAKE_EVENTS.forEach((name) => window.addEventListener(name, wake, { passive: true, once: true }));
    return () => {
      cancelled = true;
      WAKE_EVENTS.forEach((name) => window.removeEventListener(name, wake));
    };
  }, []);

  if (!SplitText) {
    return (
      <h2 id={id} className={className}>
        {text}
      </h2>
    );
  }
  return (
    <div id={id}>
      <SplitText tag="h2" text={text} splitType="words" mask delay={55} duration={1.1} ease="expo.out" textAlign="left" rootMargin="-60px" className={className} />
    </div>
  );
}
