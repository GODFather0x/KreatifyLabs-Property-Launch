"use client";

import { useRef } from "react";
import { HOME_FLOORS, TOWER } from "@/lib/tower";

const ROW = 14;
const BASE = 490;
const MIN = TOWER.firstHomeFloor;
const MAX = TOWER.lastHomeFloor;

function rowY(floor: number): number {
  return BASE - floor * ROW;
}

interface Props {
  floor: number;
  /** Matching available homes per floor, keyed by floor number. */
  matches: Record<number, number>;
  onChange: (floor: number) => void;
}

/** The tower elevation as one large vertical slider: click, drag or use the arrow keys to move between floors. */
export default function Elevation({ floor, matches, onChange }: Props) {
  const svg = useRef<SVGSVGElement>(null);

  const floorAt = (clientY: number): number => {
    const box = svg.current?.getBoundingClientRect();
    if (!box) return floor;
    const y = ((clientY - box.top) / box.height) * 500;
    return Math.min(MAX, Math.max(MIN, Math.ceil((BASE - y) / ROW)));
  };

  const step = (delta: number) => onChange(Math.min(MAX, Math.max(MIN, floor + delta)));

  const count = matches[floor] ?? 0;

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Floor"
      aria-orientation="vertical"
      aria-valuemin={MIN}
      aria-valuemax={MAX}
      aria-valuenow={floor}
      aria-valuetext={`Floor ${floor}, ${count} matching ${count === 1 ? "home" : "homes"} available`}
      className="relative h-full w-full cursor-ns-resize touch-pan-y select-none rounded-[var(--radius-md)]"
      onClick={(event) => onChange(floorAt(event.clientY))}
      onPointerDown={(event) => {
        if (event.pointerType === "touch") return;
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        if (event.pointerType === "touch" || event.buttons !== 1) return;
        const next = floorAt(event.clientY);
        if (next !== floor) onChange(next);
      }}
      onKeyDown={(event) => {
        const moves: Record<string, () => void> = {
          ArrowUp: () => step(1),
          ArrowRight: () => step(1),
          ArrowDown: () => step(-1),
          ArrowLeft: () => step(-1),
          PageUp: () => step(5),
          PageDown: () => step(-5),
          Home: () => onChange(MIN),
          End: () => onChange(MAX),
        };
        const move = moves[event.key];
        if (move) {
          event.preventDefault();
          move();
        }
      }}
    >
      <svg ref={svg} viewBox="0 0 120 500" className="h-full w-full" aria-hidden="true" focusable="false">
        <rect x="59" y="2" width="2" height="12" fill="var(--border-strong)" />
        <rect x="26" y={rowY(34)} width="68" height={ROW - 2} rx="2" fill="none" stroke="var(--border-strong)" strokeWidth="1.5" />
        {HOME_FLOORS.map((n) => {
          const found = matches[n] ?? 0;
          return (
            <rect
              key={n}
              x="26"
              y={rowY(n)}
              width="68"
              height={ROW - 2}
              rx="2"
              fill={found > 0 ? "var(--avail)" : "var(--border)"}
              opacity={found > 0 ? 0.3 + Math.min(found, 4) * 0.175 : 1}
            />
          );
        })}
        {[1, 2, 3].map((n) => (
          <rect key={n} x="10" y={rowY(n)} width="100" height={ROW - 2} rx="2" fill="var(--border)" />
        ))}
        {[5, 10, 15, 20, 25, 30].map((n) => (
          <text
            key={n}
            x="20"
            y={rowY(n) + 10}
            textAnchor="end"
            fontSize="9"
            fontFamily="var(--font-display)"
            fill="var(--text-muted)"
          >
            {n}
          </text>
        ))}
        <g
          style={{
            transform: `translateY(${rowY(floor)}px)`,
            transition: "transform var(--dur-ui) var(--ease-out)",
          }}
        >
          <rect x="22" y="-2" width="76" height={ROW + 2} rx="3" fill="none" stroke="var(--accent)" strokeWidth="3" />
          <path d="M112 6 L103 0.5 L103 11.5 Z" fill="var(--accent)" />
        </g>
      </svg>
    </div>
  );
}
