export type UnitStatus = "available" | "reserved" | "sold";
export type Aspect = "North" | "North-east" | "East" | "South-east" | "South" | "South-west" | "West" | "North-west";

export interface UnitType {
  letter: string;
  beds: 1 | 2 | 3;
  areaM2: number;
  aspect: Aspect;
  /** Rectangle on the 600 x 360 floor plate. */
  plan: { x: number; y: number; w: number; h: number };
}

export interface Unit extends UnitType {
  id: string;
  floor: number;
  status: UnitStatus;
  price: number;
}

export const TOWER = {
  name: "The Orrin",
  place: "Port Selwyn",
  floors: 34,
  firstHomeFloor: 4,
  lastHomeFloor: 33,
  firstPenthouseFloor: 31,
} as const;

const TYPICAL: UnitType[] = [
  { letter: "A", beds: 1, areaM2: 52, aspect: "North-west", plan: { x: 0, y: 0, w: 200, h: 150 } },
  { letter: "B", beds: 2, areaM2: 78, aspect: "North", plan: { x: 200, y: 0, w: 200, h: 120 } },
  { letter: "C", beds: 2, areaM2: 84, aspect: "North-east", plan: { x: 400, y: 0, w: 200, h: 150 } },
  { letter: "D", beds: 3, areaM2: 112, aspect: "South-east", plan: { x: 330, y: 210, w: 270, h: 150 } },
  { letter: "E", beds: 1, areaM2: 49, aspect: "South", plan: { x: 180, y: 240, w: 150, h: 120 } },
  { letter: "F", beds: 2, areaM2: 74, aspect: "South-west", plan: { x: 0, y: 210, w: 180, h: 150 } },
];

const PENTHOUSE: UnitType[] = [
  { letter: "A", beds: 3, areaM2: 168, aspect: "East", plan: { x: 310, y: 0, w: 290, h: 360 } },
  { letter: "B", beds: 3, areaM2: 181, aspect: "West", plan: { x: 0, y: 0, w: 290, h: 360 } },
];

export const CORE = { x: 230, y: 140, w: 140, h: 80 } as const;
export const PLATE = { w: 600, h: 360 } as const;

/** Small deterministic hash so the sample availability is stable between builds. */
function hash(floor: number, index: number): number {
  let h = (floor * 73856093) ^ ((index + 1) * 19349663);
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  return ((h ^ (h >>> 15)) >>> 0) % 100;
}

function statusFor(floor: number, index: number): UnitStatus {
  const roll = hash(floor, index);
  if (roll < 46) return "available";
  if (roll < 62) return "reserved";
  return "sold";
}

function priceFor(floor: number, areaM2: number, penthouse: boolean): number {
  const perM2 = 6400 + floor * 38 + (penthouse ? 1900 : 0);
  return Math.round((perM2 * areaM2) / 1000) * 1000;
}

export function isPenthouseFloor(floor: number): boolean {
  return floor >= TOWER.firstPenthouseFloor && floor <= TOWER.lastHomeFloor;
}

export function unitsOnFloor(floor: number): Unit[] {
  if (floor < TOWER.firstHomeFloor || floor > TOWER.lastHomeFloor) return [];
  const penthouse = isPenthouseFloor(floor);
  const types = penthouse ? PENTHOUSE : TYPICAL;
  return types.map((type, index) => ({
    ...type,
    id: `${floor}${String(index + 1).padStart(2, "0")}`,
    floor,
    status: statusFor(floor, index),
    price: priceFor(floor, type.areaM2, penthouse),
  }));
}

export const HOME_FLOORS: number[] = Array.from(
  { length: TOWER.lastHomeFloor - TOWER.firstHomeFloor + 1 },
  (_, i) => TOWER.firstHomeFloor + i,
);

export const ALL_UNITS: Unit[] = HOME_FLOORS.flatMap(unitsOnFloor);

export function findUnit(id: string): Unit | undefined {
  return ALL_UNITS.find((unit) => unit.id === id);
}

export type BedFilter = "all" | 1 | 2 | 3;

export function matchesBeds(unit: Unit, beds: BedFilter): boolean {
  return beds === "all" || unit.beds === beds;
}

export const STATUS_LABEL: Record<UnitStatus, string> = {
  available: "Available",
  reserved: "Reserved",
  sold: "Sold",
};

const priceFormat = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
  maximumFractionDigits: 0,
});

export function formatPrice(value: number): string {
  return priceFormat.format(value);
}
