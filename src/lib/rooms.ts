// Room layouts shared by the 3D interiors: the furniture, the partitions and
// the hover tooltips are all built from these.
//
// Canonical orientation: the outer side wall is at -x and the front row (+z)
// faces the facade; scenes mirror the layout into each home's own corner.

/** Room footprint in unit space; `y` lifts it to a penthouse's upper level. */
export type Room = { name: string; x: number; z: number; w: number; d: number; y?: number };

/** Partition from (x0, z0) to (x1, z1), parallel to an axis. */
type Wall = [x0: number, z0: number, x1: number, z1: number];

export type Layout = { w: number; d: number; rooms: Room[]; walls: Wall[] };

export const span = (name: string, x0: number, x1: number, z0: number, z1: number, y?: number): Room => ({
  name,
  x: (x0 + x1) / 2,
  z: (z0 + z1) / 2,
  w: x1 - x0,
  d: z1 - z0,
  y,
});

/** "12'6" × 9'0"", scaled so the rooms agree with the listed carpet area. */
export function roomSize(room: Room, carpetAreaSqFt: number, drawnArea: number): string {
  const feet = Math.sqrt(carpetAreaSqFt / drawnArea);
  const ftIn = (units: number) => {
    const inches = Math.round(units * feet * 12);
    return `${Math.floor(inches / 12)}'${inches % 12}"`;
  };
  return `${ftIn(room.w)} × ${ftIn(room.d)}`;
}

/**
 * Regular home, 0 (studio) to 4 bedrooms. The back row runs along the
 * corridor; bedrooms 3 and 4 take space from the living and dining areas.
 */
export function homeLayout(bedrooms: number): Layout {
  const w = 6.9;
  const d = 3.9;
  const [hw, hd] = [w / 2, d / 2];
  const front =
    bedrooms === 0
      ? [span("Studio Room", -hw, hw, 0.1, hd)]
      : bedrooms < 3
        ? [span("Bedroom", -hw, -0.75, 0.1, hd), span("Living Room", -0.75, hw, 0.1, hd)]
        : [
            span("Master Bedroom", -hw, -1.35, 0.1, hd),
            span("Bedroom 3", -1.35, 0.35, 0.1, hd),
            span("Living Room", 0.35, hw, 0.1, hd),
          ];
  const back = [
    span(bedrooms >= 2 ? "Bedroom 2" : "Dressing Room", -hw, -1.95, -hd, 0.1),
    span("Bathroom", -1.95, -0.75, -hd, -0.45),
    bedrooms >= 4 ? span("Bedroom 4", -0.75, 0.85, -hd, 0.1) : span("Dining", -0.75, 0.85, -hd, -0.45),
    span("Kitchen", 0.85, hw, -hd, -0.45),
  ];

  // each partition leaves a doorway
  const walls: Wall[] = [
    [-1.95, -hd, -1.95, -0.4],
    [-0.75, -hd, -0.75, -0.9],
  ];
  if (bedrooms >= 4) walls.push([0.85, -hd, 0.85, -0.35]);
  for (const r of front) {
    if (!r.name.includes("Bedroom")) continue;
    const [left, right] = [r.x - r.w / 2, r.x + r.w / 2];
    walls.push([right, 0.1, right, hd], [left, 0.1, right - 0.5, 0.1]);
  }
  return { w, d, rooms: [...front, ...back], walls };
}

/* ------------------------------ Vastu Heights ------------------------------ */

const W = 9;

const VILLA: Layout = {
  w: W,
  d: 12,
  rooms: [
    span("Living Room", -4.5, 1, 2, 6),
    span("Dining", 1, 4.5, 2, 6),
    span("Master Bedroom", -4.5, -0.5, -1.5, 2),
    span("Bathroom", -0.5, 1.5, -0.6, 2),
    span("Kitchen", 1.5, 4.5, -0.6, 2),
    span("Bedroom 2", -4.5, -1.5, -6, -1.5),
    span("Bedroom 3", -1.5, 1.5, -6, -1.5),
    span("Bedroom 4", 1.5, 4.5, -6, -1.5),
  ],
  walls: [
    [-4.5, 2, 1.5, 2],
    [-0.5, -0.6, -0.5, 2],
    [-0.5, -0.6, 0.8, -0.6],
    [1.5, -0.6, 1.5, 2],
    [-4.5, -1.5, -2.3, -1.5],
    [-1.5, -1.5, 0.7, -1.5],
    [1.5, -1.5, 3.7, -1.5],
    [-1.5, -6, -1.5, -1.5],
    [1.5, -6, 1.5, -1.5],
  ],
};

const CROWN_HOME: Layout = {
  w: W,
  d: 12,
  rooms: [
    span("Sky Lounge", -4.5, 4.5, 1.5, 6),
    span("Master Suite", -4.5, 0.5, -2.5, 1.5),
    span("Kitchen", 0.5, 4.5, -2.5, 1.5),
    span("Study", -4.5, -1, -6, -2.5),
    span("Sky Terrace", -1, 4.5, -6, -2.5),
  ],
  walls: [
    [-4.5, 1.5, -0.5, 1.5],
    [0.5, -2.5, 0.5, 1.5],
    [-4.5, -2.5, -2, -2.5],
    [-1, -6, -1, -2.5],
  ],
};

const CROWN_CLUB: Layout = {
  w: W,
  d: 12,
  rooms: [
    span("Sky Lounge", -4.5, 4.5, 1, 6),
    span("Bar", -4.5, 0, -2, 1),
    span("Private Dining", 0, 4.5, -2, 1),
    span("Kitchen", -4.5, 0, -6, -2),
    span("Sky Terrace", 0, 4.5, -6, -2),
  ],
  walls: [
    [0, -2, 0, 1],
    [0.9, 1, 4.5, 1],
    [-4.5, -2, -0.9, -2],
    [0, -6, 0, -2],
  ],
};

const OFFICE: Layout = {
  w: W,
  d: 6,
  rooms: [
    span("Open Workspace", -4.5, 1.5, -0.2, 3),
    span("Meeting Room", 1.5, 4.5, -0.2, 3),
    span("Manager's Cabin", -4.5, -1.8, -3, -0.2),
    span("Washroom", -1.8, -0.4, -3, -0.9),
    span("Pantry", -0.4, 1.5, -3, -0.9),
    span("Reception", 1.5, 4.5, -3, -0.2),
  ],
  walls: [
    [1.5, 0.6, 1.5, 3],
    [1.5, -0.2, 4.5, -0.2],
    [-4.5, -0.2, -2.6, -0.2],
    [-1.8, -3, -1.8, -0.2],
    [-0.4, -3, -0.4, -0.9],
    [-1.8, -0.9, -1, -0.9],
    [1.5, -3, 1.5, -1.2],
  ],
};

const SHOP: Layout = {
  w: W,
  d: 12,
  rooms: [
    span("Shop Floor", -4.5, 4.5, -2.4, 6),
    span("Stock Room", -4.5, -1, -6, -2.4),
    span("Washroom", -1, 1, -6, -2.4),
    span("Back Office", 1, 4.5, -6, -2.4),
  ],
  walls: [
    [-4.5, -2.4, -2, -2.4],
    [-1, -6, -1, -2.4],
    [-1, -2.4, 0.1, -2.4],
    [1, -6, 1, -2.4],
    [2, -2.4, 4.5, -2.4],
  ],
};

function stretch(l: Layout, w: number, d: number): Layout {
  const [i, k] = [w / l.w, d / l.d];
  return {
    w,
    d,
    rooms: l.rooms.map((r) => ({ ...r, x: r.x * i, z: r.z * k, w: r.w * i, d: r.d * k })),
    walls: l.walls.map(([x0, z0, x1, z1]) => [x0 * i, z0 * k, x1 * i, z1 * k]),
  };
}

/** Rooms of a Vastu Heights unit; `half` units take a whole side of the floor. */
export function vastuLayout(
  configuration: string,
  { commercial, penthouse, half }: { commercial: boolean; penthouse: boolean; half: boolean }
): Layout {
  if (penthouse) return commercial ? CROWN_CLUB : CROWN_HOME;
  if (commercial) return half ? (configuration.includes("Retail") ? SHOP : stretch(OFFICE, W, 12)) : OFFICE;
  const bedrooms = parseInt(configuration, 10) || 0; // "Studio", "Lobby Suite"
  if (half && bedrooms >= 4) {
    if (bedrooms === 4) return VILLA;
    return { ...VILLA, rooms: VILLA.rooms.map((r) => (r.name === "Dining" ? { ...r, name: "Bedroom 5" } : r)) };
  }
  return stretch(homeLayout(bedrooms), W, half ? 12 : 6);
}
