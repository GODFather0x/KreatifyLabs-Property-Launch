"use client";

import { useRef, useState } from "react";
import { asset } from "@/lib/site";

/** Ambient sound, off until asked for. The track is an original loop composed in code. */
export default function Sound() {
  const audio = useRef<HTMLAudioElement>(null);
  const [on, setOn] = useState(false);

  const toggle = () => {
    const track = audio.current;
    if (!track) return;
    if (on) {
      track.pause();
      setOn(false);
      return;
    }
    track.volume = 0.6;
    track
      .play()
      .then(() => setOn(true))
      .catch(() => setOn(false));
  };

  return (
    <>
      <audio ref={audio} src={asset("/audio/ambient.m4a")} loop preload="none" />
      <button type="button" className="icon-btn sound-btn" aria-pressed={on} aria-label={on ? "Turn sound off" : "Turn sound on"} onClick={toggle}>
        <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          {[3, 7, 11, 15].map((x, i) => (
            <path key={x} className={on ? "sound-bar" : undefined} style={{ animationDelay: `${i * 140}ms` }} d={on ? `M${x + 1} ${[6, 3, 5, 7][i]} V${[14, 17, 15, 13][i]}` : `M${x + 1} 9 V11`} />
          ))}
        </svg>
      </button>
    </>
  );
}
