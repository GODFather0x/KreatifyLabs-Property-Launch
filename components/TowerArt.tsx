const FLOOR_H = 20;
const GROUND_Y = 740;

export function floorTop(floor: number): number {
  return GROUND_Y - floor * FLOOR_H;
}

function isLit(floor: number, index: number): boolean {
  return (floor * 7 + index * 13 + ((floor * index) % 5)) % 3 === 0;
}

const LIT_TILE = Array.from({ length: 5 }, (_, row) => row).flatMap((row) =>
  Array.from({ length: 8 }, (_, col) => ({ row, col })).filter(({ row, col }) => isLit(row + 4, col)),
);

/**
 * The tower as an SVG group on a 240 x 760 grid. Ground line sits at y = 740.
 * Windows are pattern fills, not one node per window, to keep the DOM small.
 */
export function TowerGroup({
  uid,
  withLit = false,
  withBands = false,
}: {
  uid: string;
  withLit?: boolean;
  withBands?: boolean;
}) {
  const top = floorTop(33);
  return (
    <g>
      <defs>
        <pattern id={`${uid}-glass`} x="66" y={top} width="12.4" height={FLOOR_H} patternUnits="userSpaceOnUse">
          <rect x="0" y="5" width="8.4" height="11" fill="var(--tower-glass)" opacity="0.65" />
        </pattern>
        <pattern id={`${uid}-lit`} x="66" y={top} width="99.2" height={5 * FLOOR_H} patternUnits="userSpaceOnUse">
          {LIT_TILE.map(({ row, col }) => (
            <rect key={`${row}-${col}`} x={col * 12.4} y={row * FLOOR_H + 5} width="8.4" height="11" fill="var(--tower-lit)" />
          ))}
        </pattern>
      </defs>
      <rect x="118" y="22" width="4" height="40" fill="var(--tower)" />
      {/* Sky garden, floor 34 */}
      <rect x="60" y={floorTop(34)} width="120" height="3" fill="var(--tower)" />
      <rect x="60" y={floorTop(34)} width="3" height={FLOOR_H} fill="var(--tower)" />
      <rect x="177" y={floorTop(34)} width="3" height={FLOOR_H} fill="var(--tower)" />
      {[78, 100, 124, 148, 164].map((cx, i) => (
        <circle key={cx} cx={cx} cy={floorTop(34) + 12 - (i % 2) * 2} r={6 + (i % 2)} fill="var(--avail)" />
      ))}
      {/* Homes, floors 4 to 33 */}
      <rect x="60" y={top} width="120" height={30 * FLOOR_H} fill="var(--tower)" />
      <rect x="166" y={top} width="14" height={30 * FLOOR_H} fill="var(--tower-side)" />
      <rect x="66" y={top} width="96" height={30 * FLOOR_H} fill={`url(#${uid}-glass)`} />
      {/* Podium, floors 1 to 3 */}
      <rect x="30" y={floorTop(3)} width="180" height={3 * FLOOR_H} fill="var(--tower-side)" />
      <rect x="30" y={floorTop(3)} width="180" height="3" fill="var(--tower)" />
      {Array.from({ length: 11 }, (_, i) => (
        <rect key={i} x={38 + i * 15.2} y={floorTop(3) + 9} width="10" height="26" fill="var(--tower-glass)" opacity="0.75" />
      ))}
      {Array.from({ length: 6 }, (_, i) => (
        <rect key={i} x={38 + i * 28.6} y={floorTop(1) + 2} width="21" height="18" fill="var(--sun)" opacity="0.9" />
      ))}
      {withLit ? (
        <g className="tower-lit" opacity="0">
          <rect x="66" y={top} width="96" height={30 * FLOOR_H} fill={`url(#${uid}-lit)`} />
          {Array.from({ length: 11 }, (_, i) => (
            <rect key={i} x={38 + i * 15.2} y={floorTop(3) + 9} width="10" height="26" fill="var(--tower-lit)" />
          ))}
        </g>
      ) : null}
      {withBands ? (
        <g fill="none" stroke="var(--accent)" strokeWidth="4">
          <rect className="tower-band" x="22" y={floorTop(1) - 2} width="196" height={FLOOR_H + 4} rx="4" opacity="0" />
          <rect className="tower-band" x="22" y={floorTop(3) - 4} width="196" height={2 * FLOOR_H + 6} rx="4" opacity="0" />
          <rect className="tower-band" x="52" y={floorTop(30) - 2} width="136" height={27 * FLOOR_H + 2} rx="4" opacity="0" />
          <rect className="tower-band" x="52" y={floorTop(34) - 6} width="136" height={4 * FLOOR_H + 6} rx="4" opacity="0" />
        </g>
      ) : null}
    </g>
  );
}

/** A harbour scene on an 800 x 760 grid with the tower in the middle. Decorative: hidden from assistive tech. */
export function HarbourScene({
  uid,
  className,
  withLit = false,
  withBands = false,
}: {
  uid: string;
  className?: string;
  withLit?: boolean;
  withBands?: boolean;
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 800 760"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      <circle className="scene-sun" cx="590" cy="250" r="54" fill="var(--sun)" />
      <g fill="var(--city-far)">
        <rect x="0" y="560" width="90" height="180" />
        <rect x="96" y="500" width="60" height="240" />
        <rect x="170" y="590" width="80" height="150" />
        <rect x="560" y="540" width="70" height="200" />
        <rect x="640" y="600" width="110" height="140" />
        <rect x="756" y="520" width="44" height="220" />
      </g>
      <g fill="var(--city)">
        <rect x="30" y="640" width="120" height="100" />
        <rect x="160" y="610" width="70" height="130" />
        <rect x="520" y="630" width="90" height="110" />
        <rect x="620" y="660" width="140" height="80" />
      </g>
      <g transform="translate(280 0)">
        <TowerGroup uid={uid} withLit={withLit} withBands={withBands} />
      </g>
      <rect x="0" y="740" width="800" height="20" fill="var(--water)" />
      <rect x="0" y="738" width="800" height="3" fill="var(--tower)" />
    </svg>
  );
}
