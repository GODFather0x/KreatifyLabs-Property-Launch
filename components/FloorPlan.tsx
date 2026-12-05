"use client";

import { CORE, PLATE, STATUS_LABEL, type Unit } from "@/lib/tower";

interface Props {
  floor: number;
  units: Unit[];
  selectedId: string | null;
  isMatch: (unit: Unit) => boolean;
  onSelect: (id: string) => void;
}

const FILL: Record<Unit["status"], string> = {
  available: "var(--avail)",
  reserved: "var(--reserved)",
  sold: "url(#sold-hatch)",
};

/**
 * Floor plate drawn from unit rectangles. It mirrors the list beside it, which is the keyboard and screen reader path,
 * so the drawing itself is hidden from assistive tech.
 */
export default function FloorPlan({ floor, units, selectedId, isMatch, onSelect }: Props) {
  return (
    <svg viewBox="-6 -6 612 372" className="h-auto w-full" aria-hidden="true" focusable="false">
      <defs>
        <pattern id="sold-hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="10" height="10" fill="var(--surface)" />
          <rect width="3" height="10" fill="var(--sold)" opacity="0.45" />
        </pattern>
      </defs>
      <rect x="0" y="0" width={PLATE.w} height={PLATE.h} rx="6" fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="2" />
      {units.length > 2 ? (
        <g>
          <rect x={CORE.x} y={CORE.y} width={CORE.w} height={CORE.h} rx="4" fill="var(--border)" />
          <text x={CORE.x + CORE.w / 2} y={CORE.y + CORE.h / 2 + 6} textAnchor="middle" fontSize="17" fontFamily="var(--font-display)" fill="var(--text-muted)">
            Lifts and stairs
          </text>
        </g>
      ) : (
        <rect x="290" y="120" width="20" height="120" rx="4" fill="var(--border)" />
      )}
      {units.map((unit) => {
        const selected = unit.id === selectedId;
        const match = isMatch(unit);
        const { x, y, w, h } = unit.plan;
        return (
          <g
            key={unit.id}
            className="unit-shape"
            data-plan-unit={unit.id}
            opacity={match || selected ? 1 : 0.35}
            onClick={() => onSelect(unit.id)}
          >
            <rect
              x={x + 5}
              y={y + 5}
              width={w - 10}
              height={h - 10}
              rx="5"
              fill={selected ? "var(--accent)" : FILL[unit.status]}
              fillOpacity={selected ? 0.16 : unit.status === "sold" ? 1 : 0.18}
              stroke={selected ? "var(--accent)" : `var(--${unit.status === "available" ? "avail" : unit.status})`}
              strokeWidth={selected ? 4 : 2}
              strokeDasharray={unit.status === "reserved" && !selected ? "8 6" : undefined}
            />
            <text x={x + 20} y={y + 40} fontSize="24" fontWeight="650" fontFamily="var(--font-display)" fill="var(--text)">
              {unit.id}
            </text>
            <text x={x + 20} y={y + 64} fontSize="17" fontFamily="var(--font-display)" fill="var(--text)">
              {unit.beds} bed, {STATUS_LABEL[unit.status].toLowerCase()}
            </text>
          </g>
        );
      })}
      <title>{`Plan of floor ${floor}`}</title>
    </svg>
  );
}
