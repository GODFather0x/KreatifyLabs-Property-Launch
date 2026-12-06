"use client";

import { useEffect, useRef } from "react";
import { ALL_UNITS, TOWER } from "@/lib/tower";
import { asset } from "@/lib/site";

const CLIPS = [
  { id: "approach", title: "", body: "", floors: "" },
  {
    id: "arcade",
    title: "It starts at the water",
    body: "A public arcade runs the length of the quay.",
    floors: "Ground floor",
  },
  {
    id: "rise",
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

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/**
 * The building's story as one sticky stage of film. Native scroll scrubs each clip forwards and backwards
 * (the files are encoded with every frame as a keyframe) and crossfades to the next.
 * Reduced motion and data saver keep the still posters and the same text.
 */
export default function Journey() {
  const root = useRef<HTMLElement>(null);
  const available = ALL_UNITS.filter((unit) => unit.status === "available").length;

  useEffect(() => {
    const section = root.current;
    if (!section) return;
    const videos = Array.from(section.querySelectorAll<HTMLVideoElement>("video"));
    const layers = Array.from(section.querySelectorAll<HTMLElement>("[data-layer]"));
    const beats = Array.from(section.querySelectorAll<HTMLElement>("[data-beat]"));
    const hero = section.querySelector<HTMLElement>("[data-hero]");
    const dip = section.querySelector<HTMLElement>("[data-dip]");
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches || Boolean(connection?.saveData);
    let frame = 0;

    // Phones and small windows get a lighter 360p encode; larger screens get 540p.
    const small = window.matchMedia("(max-width: 899px), (pointer: coarse)").matches;
    // Film waits until the page has loaded and gone quiet, or until the visitor starts to scroll.
    let ready = false;
    const poster = (video: HTMLVideoElement | undefined) => {
      if (video && !video.poster && video.dataset.poster) video.poster = video.dataset.poster;
    };
    const warm = (index: number) => {
      const video = videos[index];
      poster(video);
      if (!video || still || video.src || (!ready && window.scrollY < 8)) return;
      video.src = `${video.dataset.src}${small ? "-s" : ""}.mp4`;
      video.preload = "auto";
      video.load();
    };

    const render = () => {
      frame = 0;
      const box = section.getBoundingClientRect();
      if (box.bottom < 0 || box.top > window.innerHeight) return;
      const total = clamp(-box.top / Math.max(1, box.height - window.innerHeight)) * CLIPS.length;
      const index = Math.min(CLIPS.length - 1, Math.floor(total));
      const within = total - index;
      warm(index);
      if (within > 0.5) warm(index + 1);
      layers.forEach((layer, i) => {
        // The next clip fades in over the last tenth of the current one.
        const opacity = i === index ? 1 : i === index + 1 ? clamp((within - 0.9) / 0.1) : i < index ? 1 : 0;
        layer.style.opacity = String(opacity);
      });
      const video = videos[index];
      if (video && !still && video.duration) {
        const wanted = clamp(within / 0.92) * Math.max(0, video.duration - 0.05);
        if (Math.abs(video.currentTime - wanted) > 0.02) video.currentTime = wanted;
      }
      if (hero) hero.dataset.on = String(index === 0 && within < 0.72);
      beats.forEach((beat) => {
        beat.dataset.on = String(Number(beat.dataset.beat) === index && within < 0.9);
      });
      // The stage dips to black over the last stretch so the cut to the model is soft.
      if (dip) dip.style.opacity = String(clamp((total / CLIPS.length - 0.945) / 0.04));
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(render);
    };
    const start = () => {
      ready = true;
      videos.forEach(poster);
      queue();
    };
    let timer = 0;
    const settle = () => {
      timer = window.setTimeout(start, 900);
    };
    if (document.readyState === "complete") settle();
    else window.addEventListener("load", settle, { once: true });
    render();
    videos.forEach((video) => video.addEventListener("loadedmetadata", queue));
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      window.removeEventListener("load", settle);
      videos.forEach((video) => video.removeEventListener("loadedmetadata", queue));
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
    };
  }, []);

  return (
    <section ref={root} id="journey" aria-labelledby="journey-title" className="relative" style={{ height: `${CLIPS.length * 220}svh` }}>
      <div className="sticky top-0 h-[100svh] overflow-hidden bg-bg">
        {CLIPS.map((clip, i) => (
          <div key={clip.id} data-layer className="absolute inset-0" style={{ opacity: i === 0 ? 1 : 0 }}>
            {i === 0 ? (
              // The opening still is a real image so it paints first; the film loads over it.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={asset(`/film/${clip.id}.webp`)} alt="" width={960} height={540} fetchPriority="high" decoding="sync" className="absolute inset-0 h-full w-full object-cover" />
            ) : null}
            <video
              className="relative h-full w-full object-cover"
              data-src={asset(`/film/${clip.id}`)}
              data-poster={i === 0 ? undefined : asset(`/film/${clip.id}.webp`)}
              muted
              playsInline
              preload="none"
              aria-hidden="true"
              tabIndex={-1}
            />
          </div>
        ))}
        <div className="film-grain absolute inset-0" aria-hidden="true" />
        <div className="film-shade absolute inset-0" />

        <div data-hero data-on="true" className="film-text container absolute inset-x-0 bottom-[11svh] md:bottom-[14svh]">
          <h1 id="journey-title" className="max-w-[13ch] text-[length:var(--text-display)] leading-[0.98] tracking-[-0.03em]">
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
          <div className="rise mt-8 flex flex-wrap gap-3">
            <a href="#homes" className="btn btn-primary">
              Choose a floor
            </a>
            <a href="#building" className="btn btn-ghost">
              See the building
            </a>
          </div>
        </div>

        <ol id="building" className="list-none">
          {CLIPS.map((clip, i) =>
            clip.title ? (
            <li key={clip.id} data-beat={i} data-on="false" className="film-text container absolute inset-x-0 bottom-[11svh] md:bottom-[14svh]">
              <h2 className="max-w-[12ch] text-[length:var(--text-hero)] leading-[1] tracking-[-0.025em]">{clip.title}</h2>
              <p className="mt-5 max-w-[26rem] text-[length:var(--text-lg)] leading-[1.45]">{clip.body}</p>
              <p className="ui nums mt-4 text-[length:var(--text-sm)] font-medium text-accent-text">{clip.floors}</p>
            </li>
            ) : null,
          )}
        </ol>
        {/* The film closes on a line that hands over to the model, so the cut is never an empty screen. */}
        <div data-dip className="pointer-events-none absolute inset-0 bg-bg" style={{ opacity: 0 }} aria-hidden="true">
          <div className="dip-line">
            <p>Now choose your floor</p>
            <p className="ui nums text-[length:var(--text-sm)] text-muted">
              {available} of {ALL_UNITS.length} homes available
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
