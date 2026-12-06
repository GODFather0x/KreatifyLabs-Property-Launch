"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ALL_UNITS,
  HOME_FLOORS,
  TOWER,
  formatPrice,
  isPenthouseFloor,
  matchesBeds,
  unitsOnFloor,
  type BedFilter,
  type Unit,
} from "@/lib/tower";
import { useUrlState } from "@/lib/useUrlState";
import { scene, touchScene } from "@/lib/sceneStore";
import Elevation from "./Elevation";
import FloorPlan from "./FloorPlan";
import StatusMark from "./StatusMark";
import EnquiryDialog from "./EnquiryDialog";
import RevealHeading from "./RevealHeading";

const BED_OPTIONS: { value: BedFilter; label: string; name: string }[] = [
  { value: "all", label: "All", name: "homes" },
  { value: 1, label: "1", name: "one-bedroom homes" },
  { value: 2, label: "2", name: "two-bedroom homes" },
  { value: 3, label: "3", name: "three-bedroom homes" },
];

function Chevron({ up }: { up: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
      <path d={up ? "M3 10.5 L8 5.5 L13 10.5" : "M3 5.5 L8 10.5 L13 5.5"} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const pinnedSheet = () =>
  window.matchMedia("(max-width: 899px)").matches && document.documentElement.classList.contains("scene-can");

export default function Residences() {
  const [{ floor, unitId, beds, availableOnly }, update] = useUrlState();
  const [enquiring, setEnquiring] = useState(false);
  const detail = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);

  const matches = useMemo(() => {
    const out: Record<number, number> = {};
    for (const unit of ALL_UNITS) {
      if (unit.status === "available" && matchesBeds(unit, beds)) out[unit.floor] = (out[unit.floor] ?? 0) + 1;
    }
    return out;
  }, [beds]);

  const units = useMemo(() => unitsOnFloor(floor), [floor]);
  const isMatch = (unit: Unit) => matchesBeds(unit, beds) && (!availableOnly || unit.status === "available");
  const listed = units.filter(isMatch);
  const selected = units.find((unit) => unit.id === unitId) ?? null;
  const availableHere = units.filter((unit) => unit.status === "available").length;
  const totalMatches = Object.values(matches).reduce((sum, n) => sum + n, 0);
  const floorsWithMatches = Object.keys(matches).length;
  const bedName = BED_OPTIONS.find((option) => option.value === beds)?.name ?? "homes";

  const nearestFloor = useMemo(() => {
    const candidates = HOME_FLOORS.filter((n) => n !== floor && (matches[n] ?? 0) > 0);
    return candidates.sort((a, b) => Math.abs(a - floor) - Math.abs(b - floor) || a - b)[0] ?? null;
  }, [floor, matches]);

  const nearestAvailable = useMemo(() => {
    if (!selected || selected.status !== "sold") return null;
    return (
      ALL_UNITS.filter((unit) => unit.status === "available" && unit.beds === selected.beds).sort(
        (a, b) => Math.abs(a.floor - selected.floor) - Math.abs(b.floor - selected.floor) || a.floor - b.floor,
      )[0] ?? null
    );
  }, [selected]);

  const goToFloor = (next: number) => update({ floor: next, unitId: null });

  const select = (id: string) => {
    update({ unitId: id });
    // On the pinned phone sheet the detail is already in view; scrolling the page would unpin it.
    if (pinnedSheet()) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() => detail.current?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" }));
  };

  /* Mirror the picker into the WebGL scene: which floor is open, which homes match, which one is selected. */
  useEffect(() => {
    scene.floor = floor;
    scene.units = units;
    scene.selectedId = selected?.id ?? null;
    scene.matching = new Set(units.filter((unit) => matchesBeds(unit, beds) && (!availableOnly || unit.status === "available")).map((unit) => unit.id));
    scene.onPickUnit = (id) => update({ unitId: id });
    touchScene();
  }, [floor, units, selected, beds, availableOnly, update]);

  /* Phone: keep the chosen home's card in view in the sideways list, also when it was picked on the model. */
  useEffect(() => {
    const row = list.current;
    if (!row || !selected || row.scrollWidth <= row.clientWidth) return;
    const card = row.querySelector<HTMLElement>(`[data-unit="${selected.id}"]`);
    if (!card) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    row.scrollTo({ left: card.offsetLeft - row.offsetLeft - 16, behavior: reduce ? "auto" : "smooth" });
  }, [selected]);

  return (
    <section id="homes" aria-labelledby="homes-title" className="homes">
      <div className="container">
        <div className="picker-panel" data-ui>
          <RevealHeading id="homes-title" text="Open any floor" className="text-[length:var(--text-2xl)] leading-[1.04]" />
          <p className="only-wide mt-3 text-muted">
            Pick a floor and the tower lifts apart to show its homes. Tap a home in the building or in the list.
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3 min-[900px]:mt-6 min-[900px]:gap-x-5">
            <div role="group" aria-labelledby="beds-label" className="flex items-center gap-3">
              <span id="beds-label" className="ui text-[length:var(--text-sm)] font-medium max-[899px]:sr-only">
                Bedrooms
              </span>
              <div className="flex w-fit gap-1 rounded-full border border-line-strong p-1">
                {BED_OPTIONS.map((option) => (
                  <button
                    key={option.label}
                    type="button"
                    className="seg nums"
                    aria-pressed={beds === option.value}
                    onClick={() => update({ beds: option.value })}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
            <label className="ui flex min-h-11 cursor-pointer items-center gap-2.5 text-[length:var(--text-sm)] font-medium">
              <input
                type="checkbox"
                className="h-5 w-5 accent-[var(--accent)]"
                checked={availableOnly}
                onChange={(event) => update({ availableOnly: event.target.checked })}
              />
              Available<span className="max-[899px]:sr-only"> only</span>
            </label>
          </div>
          <p className="only-wide ui nums mt-3 text-[length:var(--text-sm)] text-muted" data-testid="match-summary">
            {totalMatches} available {bedName} on {floorsWithMatches} floors
          </p>

          <div className="picker-grid mt-4 min-[900px]:mt-6">
            <div className="picker-elev">
              <Elevation floor={floor} matches={matches} onChange={goToFloor} />
            </div>

            <div className="flex items-start justify-between gap-4">
              <div aria-live="polite" aria-atomic="true">
                <h3 className="nums text-[length:var(--text-xl)] leading-tight" data-testid="floor-title">
                  Floor {floor}
                </h3>
                <p className="ui nums mt-1 text-[length:var(--text-sm)] text-muted">
                  {isPenthouseFloor(floor) ? "Penthouse floor. " : ""}
                  {availableHere} of {units.length} homes available
                </p>
              </div>
              <div className="flex gap-2">
                <button type="button" className="icon-btn" aria-label="Down one floor" disabled={floor <= TOWER.firstHomeFloor} onClick={() => goToFloor(floor - 1)}>
                  <Chevron up={false} />
                </button>
                <button type="button" className="icon-btn" aria-label="Up one floor" disabled={floor >= TOWER.lastHomeFloor} onClick={() => goToFloor(floor + 1)}>
                  <Chevron up />
                </button>
              </div>
            </div>

            <div>
              {listed.length > 0 ? (
                <ul ref={list} className="unit-list grid gap-1">
                  {listed.map((unit) => (
                    <li key={unit.id} data-unit={unit.id}>
                      <button type="button" className="unit-row" aria-pressed={unit.id === selected?.id} onClick={() => select(unit.id)}>
                        <span className="ui nums text-[length:var(--text-lg)] font-semibold">{unit.id}</span>
                        <span className="ui text-[length:var(--text-sm)] text-muted">
                          {unit.beds} bed, {unit.areaM2} m², {unit.aspect.toLowerCase()}
                          <span className="nums block font-medium text-ink">{formatPrice(unit.price)}</span>
                        </span>
                        <StatusMark status={unit.status} />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="rounded-[var(--radius-md)] border border-dashed border-line-strong p-5" data-testid="empty">
                  <p className="ui font-medium">Nothing on floor {floor} matches these filters.</p>
                  {nearestFloor !== null ? (
                    <button type="button" className="btn btn-ghost mt-3" onClick={() => goToFloor(nearestFloor)}>
                      Go to floor {nearestFloor}
                    </button>
                  ) : (
                    <button type="button" className="btn btn-ghost mt-3" onClick={() => update({ beds: "all", availableOnly: false })}>
                      Clear filters
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* The drawn plan stands in for the 3D floor when the scene is not running. */}
          <div className="no-scene mt-6">
            <FloorPlan floor={floor} units={units} selectedId={selected?.id ?? null} isMatch={isMatch} onSelect={select} />
          </div>
          <p className="only-wide ui mt-4 flex flex-wrap gap-x-5 gap-y-1 text-[length:var(--text-sm)] text-muted">
            <StatusMark status="available" />
            <StatusMark status="reserved" />
            <StatusMark status="sold" />
          </p>

          <div ref={detail} className="mt-3 scroll-mt-24 min-[900px]:mt-6">
            {selected ? (
              <div className="rounded-[var(--radius-md)] border border-line bg-surface p-4 min-[900px]:p-5" data-testid="detail">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="nums text-[length:var(--text-xl)] leading-tight">Home {selected.id}</h3>
                  <StatusMark status={selected.status} />
                </div>
                <p className="only-phone ui nums mt-1 text-[length:var(--text-sm)] text-muted">
                  {selected.beds} bed, {selected.areaM2} m², faces {selected.aspect.toLowerCase()}.{" "}
                  <span className="font-medium text-ink">{formatPrice(selected.price)}</span>
                </p>
                <dl className="only-wide ui nums mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[length:var(--text-sm)]">
                  <dt className="text-muted">Floor</dt>
                  <dd className="text-right font-medium">{selected.floor}</dd>
                  <dt className="text-muted">Bedrooms</dt>
                  <dd className="text-right font-medium">{selected.beds}</dd>
                  <dt className="text-muted">Internal area</dt>
                  <dd className="text-right font-medium">{selected.areaM2} m²</dd>
                  <dt className="text-muted">Faces</dt>
                  <dd className="text-right font-medium">{selected.aspect}</dd>
                  <dt className="text-muted">Guide price</dt>
                  <dd className="text-right text-[length:var(--text-base)] font-semibold">{formatPrice(selected.price)}</dd>
                </dl>
                {selected.status === "sold" ? (
                  <div className="mt-3 min-[900px]:mt-5">
                    <p className="only-wide text-muted">This home has been sold.</p>
                    {nearestAvailable ? (
                      <button
                        type="button"
                        className="btn btn-primary mt-3 w-full"
                        onClick={() => update({ floor: nearestAvailable.floor, unitId: nearestAvailable.id })}
                      >
                        See home {nearestAvailable.id} instead
                      </button>
                    ) : null}
                  </div>
                ) : (
                  <button type="button" className="btn btn-primary mt-3 w-full min-[900px]:mt-5" onClick={() => setEnquiring(true)}>
                    {selected.status === "reserved" ? "Join the waiting list" : `Book a viewing of ${selected.id}`}
                  </button>
                )}
              </div>
            ) : (
              <div className="rounded-[var(--radius-md)] border border-dashed border-line-strong p-4 min-[900px]:p-5">
                <p className="ui font-medium">No home selected yet</p>
                <p className="mt-1 text-muted">Pick one to see its price and book a viewing.</p>
              </div>
            )}
          </div>
        </div>
      </div>
      {enquiring && selected && selected.status !== "sold" ? (
        <EnquiryDialog key={selected.id} unit={selected} onClose={() => setEnquiring(false)} />
      ) : null}
    </section>
  );
}
