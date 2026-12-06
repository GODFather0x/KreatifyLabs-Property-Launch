"use client";

import { useEffect, useRef } from "react";
import { ALL_UNITS, TOWER } from "@/lib/tower";
import { asset } from "@/lib/site";

const CHAPTERS = [
  {
    id: "water",
    title: "It starts at the water",
    body: "A public arcade runs the length of the quay.",
    floors: "Ground floor",
  },
  {
    id: "homes",
    title: "Six homes to a floor",
    body: "Every living room gets a corner or a full wall of glass.",
    floors: "Floors 4 to 33",
  },
  {
    id: "garden",
    title: "A garden on the roof",
    body: "Planted, sheltered, and any resident's to book for an evening.",
    floors: "Floor 34",
  },
] as const;

/** Scroll length of the story: one screen for each hold of the camera, plus the travel between them. */
const LENGTH_SVH = 560;
const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

/**
 * The building story. The live 3D scene sits behind this section as a fixed backdrop and the camera in it follows
 * scroll progress (see Director and the scene's Rig). This component owns the words: a headline, then one short
 * chapter for each place the camera rests. A still stands in until the scene is running, and stays where it cannot run.
 */
export default function Journey() {
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    const section = root.current;
    if (!section) return;
    const hero = section.querySelector<HTMLElement>("[data-hero]");
    const beats = Array.from(section.querySelectorAll<HTMLElement>("[data-beat]"));
    let frame = 0;

    const render = () => {
      frame = 0;
      const rect = section.getBoundingClientRect();
      const progress = clamp(-rect.top / Math.max(1, rect.height - window.innerHeight));
      // The camera rests at 0, 1/3, 2/3 and 1. Words are fully in at each rest and gone by the middle of each move.
      const at = progress * 3;
      if (hero) {
        const out = clamp(at / 0.36);
        hero.style.opacity = String(1 - out);
        hero.style.transform = `translate3d(0, ${-out * 28}px, 0)`;
        hero.style.pointerEvents = out > 0.5 ? "none" : "";
      }
      beats.forEach((beat, i) => {
        const distance = Math.abs(at - (i + 1));
        const on = clamp(1 - (distance - 0.2) / 0.22);
        beat.style.opacity = String(on);
        beat.style.transform = `translate3d(0, ${(1 - on) * (at < i + 1 ? 22 : -22)}px, 0)`;
        beat.toggleAttribute("inert", on < 0.5);
      });
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(render);
    };
    render();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
    };
  }, []);

  const available = ALL_UNITS.filter((unit) => unit.status === "available").length;

  return (
    <section ref={root} id="journey" aria-labelledby="journey-title" className="relative z-10" style={{ height: `${LENGTH_SVH}svh` }}>
      {/* Lands the "See the building" link on the first chapter. */}
      <div id="building" className="pointer-events-none absolute left-0 h-px w-px" style={{ top: `${(LENGTH_SVH - 100) / 3}svh` }} />

      <picture>
        <source media="(min-width: 900px)" srcSet={asset("/poster/quay-wide.webp")} width={1920} height={1080} />
        <img src={asset("/poster/quay-tall.webp")} alt="" width={900} height={1600} fetchPriority="high" decoding="sync" className="story-poster" />
      </picture>

      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <div className="story-veil" />

        <div data-hero className="container absolute inset-x-0 bottom-[9svh] md:bottom-[13svh]">
          <h1 id="journey-title" className="max-w-[15ch] text-[length:var(--text-display)] leading-[0.98] tracking-[-0.03em]">
            <span className="hero-line">
              <span>Thirty floors</span>
            </span>
            <span className="hero-line">
              <span>above the harbour</span>
            </span>
          </h1>
          <p className="rise mt-6 max-w-[24rem] text-[length:var(--text-lg)] leading-[1.45]">
            <span className="nums">{ALL_UNITS.length}</span> homes on the old quay in {TOWER.place}. <span className="nums">{available}</span> still
            available.
          </p>
          <div className="rise mt-7 flex flex-wrap gap-3">
            <a href="#homes" className="btn btn-primary">
              Choose a floor
            </a>
            <a href="#building" className="btn btn-ghost">
              See the building
            </a>
          </div>
        </div>

        <ol className="contents">
          {CHAPTERS.map((chapter) => (
            <li key={chapter.id} data-beat className="story-beat container absolute inset-x-0 bottom-[11svh] md:bottom-[18svh]" style={{ opacity: 0 }}>
              <h2 className="max-w-[12ch] text-[length:var(--text-hero)] leading-[1] tracking-[-0.025em]">{chapter.title}</h2>
              <p className="mt-5 max-w-[24rem] text-[length:var(--text-lg)] leading-[1.45]">{chapter.body}</p>
              <p className="ui nums mt-4 text-[length:var(--text-sm)] font-medium text-accent-text">{chapter.floors}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
