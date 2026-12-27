// Lazy dollhouse interiors, constructed the first time a floor is opened
// (Phase-4 asset loading). Each home gets oak plank flooring, an emissive
// availability rim, perimeter walls with window gaps, room partitions and a
// furnished layout seeded by its unit letter + configuration. Click targets
// and DOM labels are registered per home.

import * as pc from "playcanvas";
import type { PublicFloor, PublicHome } from "@/lib/types";
import { TOWER, unitRect, penthouseRect, floorY, AVAILABILITY_COLOR } from "@/lib/layout";
import { homeLayout, roomSize, span, type Layout, type Room } from "@/lib/rooms";
import { makeMaterial } from "./materials";
import type { V3 } from "./builder";
import type { SceneContext } from "./context";
import type { SceneMode } from "./theme";
import { escapeHTML, type LabelHandle } from "./labels";
import type { HoverZone } from "./site";

export type HomeTarget = { home: PublicHome; aabb: pc.BoundingBox };

export type FloorInterior = {
  setVisible(v: boolean): void;
  setSelectedHome(id: string | null): void;
  applyMode(mode: SceneMode): void;
  targets: HomeTarget[];
  rooms: HoverZone[];
};

const cache = new Map<string, pc.StandardMaterial>();

export function clearInteriorCache() {
  cache.clear();
}

function bedroomsOf(home: PublicHome): number {
  if (/studio/i.test(home.configuration ?? "")) return 1;
  const n = parseInt(home.configuration ?? "", 10);
  return Number.isFinite(n) ? Math.max(1, Math.min(n, 4)) : 2;
}

export function buildFloorInterior(
  ctx: SceneContext,
  parent: pc.Entity,
  floor: PublicFloor,
  onSelect: (home: PublicHome) => void
): FloorInterior {
  const b = ctx.builder;
  const baseY = floorY(floor.number);
  const mat = (key: string, opts: Parameters<typeof makeMaterial>[1]) => {
    let m = cache.get(key);
    if (!m) {
      m = makeMaterial(ctx.store, opts);
      cache.set(key, m);
    }
    return m;
  };

  // shared deck
  const deck = mat("deck", { color: "#dcd6c9", rough: 0.9 });
  b.box("deck", deck, { parent, p: [0, TOWER.slabThickness + 0.005, 0], s: [TOWER.width, 0.02, TOWER.depth] });

  const targets: HomeTarget[] = [];
  const rooms: HoverZone[] = [];
  const labels: { handle: LabelHandle; home: PublicHome }[] = [];
  const rims: { mat: pc.StandardMaterial; home: PublicHome }[] = [];

  floor.homes.forEach((home, i) => {
    const rect = floor.penthouse ? penthouseRect(i) : unitRect(i);
    const seed = floor.number * 53 + i * 17;
    const sx = rect.x < 0 ? 1 : -1;
    const sz = !floor.penthouse && rect.z < 0 ? -1 : 1;
    const g = b.group(`home-${home.id}`, parent, [rect.x, TOWER.slabThickness, rect.z]);

    // availability rim (selection highlight)
    const rimColor = AVAILABILITY_COLOR[home.availability] ?? "#cbd5e1";
    const rim = makeMaterial(ctx.store, { color: rimColor, emissive: rimColor, emissiveIntensity: 0.12 });
    rims.push({ mat: rim, home });
    b.box("rim", rim, { parent: g, p: [0, 0.02, 0], s: [rect.w - 0.12, 0.045, rect.d - 0.12] });

    // oak plank floor
    const planks = mat(`planks-${Math.round(rect.w)}`, {
      color: "#dcc8a8",
      pbr: { asset: "brown_planks_09", tiling: [rect.w / 2.4, rect.d / 2.4], normalScale: 0.6 },
    });
    b.box("floor", planks, { parent: g, p: [0, 0.052, 0], s: [rect.w - 0.3, 0.03, rect.d - 0.3] });

    const F = b.group("furnish", g, [0, 0.067, 0]);
    const layout = homeLayout(bedroomsOf(home));
    const kit = furnitureKit(ctx, F, seed, mat, sx, sz);
    if (floor.penthouse) buildPenthouseUnit(kit);
    else buildUnit(kit, layout);

    // room tooltips, sized so the rooms agree with the listed carpet area
    if (!home.isPrivate) {
      const drawnArea = floor.penthouse ? PENTHOUSE_AREA : layout.w * layout.d;
      for (const room of floor.penthouse ? PENTHOUSE_ROOMS : layout.rooms) {
        const y = baseY + TOWER.slabThickness + 0.067 + (room.y ?? 0) + 0.28;
        rooms.push({
          id: `${home.id}/${room.name}`,
          name: room.name,
          detail: home.carpetAreaSqFt ? roomSize(room, home.carpetAreaSqFt, drawnArea) : home.label,
          aabb: new pc.BoundingBox(
            new pc.Vec3(rect.x + room.x * sx, y, rect.z + room.z * sz),
            new pc.Vec3(room.w / 2, 0.28, room.d / 2)
          ),
        });
      }
    }

    // pick target + label
    const homeH = floor.penthouse ? 1 : 0.45;
    targets.push({
      home,
      aabb: new pc.BoundingBox(
        new pc.Vec3(rect.x, baseY + TOWER.slabThickness + homeH, rect.z),
        new pc.Vec3(rect.w / 2 - 0.06, homeH, rect.d / 2 - 0.06)
      ),
    });
    const handle = ctx.labels.add(labelHTML(home.label, false), 1, { minScale: 1 });
    handle.setWorld(rect.x, baseY + (floor.penthouse ? 2.45 : 1.15), rect.z);
    labels.push({ handle, home });
  });

  let selected: string | null = null;
  return {
    targets,
    rooms,
    setVisible(v: boolean) {
      for (const l of labels) l.handle.setVisible(v);
    },
    setSelectedHome(id: string | null) {
      if (selected === id) return;
      selected = id;
      for (const r of rims) {
        r.mat.emissiveIntensity = r.home.id === id ? 0.7 : 0.12;
        r.mat.update();
      }
      for (const l of labels) {
        l.handle.el.innerHTML = labelHTML(l.home.label, l.home.id === id);
      }
    },
    applyMode() {
      /* interiors read the global lighting; nothing extra needed */
    },
  };

  function labelHTML(text: string, sel: boolean): string {
    const bg = sel ? "rgba(15,23,42,0.95)" : "rgba(255,255,255,0.92)";
    const fg = sel ? "#fff" : "#1e293b";
    return `<div style="padding:4px 10px;border-radius:999px;background:${bg};color:${fg};font:600 11px/1.2 system-ui;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.25)">${escapeHTML(text)}</div>`;
  }
}

/* ------------------------------ unit layout ------------------------------ */

type MatFn = (key: string, opts: Parameters<typeof makeMaterial>[1]) => pc.StandardMaterial;

type Kit = ReturnType<typeof furnitureKit>;

/**
 * Furniture in unit space. sx/sz mirror the canonical layout into the unit's
 * own quadrant so its front row always faces the outer facade.
 */
function furnitureKit(ctx: SceneContext, parent: pc.Entity, seed: number, mat: MatFn, sx: 1 | -1, sz: 1 | -1) {
  const b = ctx.builder;
  const wall = mat("wall", { color: "#f1ece2", rough: 0.9 });
  const sill = mat("wall-accent", { color: "#d8cdbb", rough: 0.9 });
  const sheer = mat("sheer", { color: "#f6f1e6", rough: 1, opacity: 0.45 });
  const sofa = mat("sofa", { color: "#a39584", rough: 0.95 });
  const sofaDark = mat("sofa-d", { color: "#7c6f5e", rough: 0.95 });
  const wood = mat("wood-dark", { color: "#6b4f33", rough: 0.6 });
  const rugMat = mat(`rug-${seed % 3}`, { color: ["#a9b4a0", "#b9a08a", "#9aa4b4"][seed % 3], rough: 1 });
  const screen = mat("tv", { color: "#10141a", rough: 0.3, metal: 0.4 });
  const counter = mat("counter", { color: "#d9d2c4", rough: 0.25, metal: 0.05 });
  const cabinet = mat("cabinet", { color: "#7a6a55", rough: 0.7 });
  const steel = mat("fridge", { color: "#b9c0c6", rough: 0.3, metal: 0.6 });
  const tile = mat("bath", { color: "#dde6ea", rough: 0.25 });
  const bedBase = mat("bed-base", { color: "#9a8265", rough: 0.8 });
  const mattress = mat("mattress", { color: "#f4efe3", rough: 0.95 });
  const pot = mat("pot", { color: "#8d8678", rough: 0.8 });
  const leaf = mat("leaf", { color: "#4d6b3a", rough: 1 });

  const box = (name: string, m: pc.StandardMaterial, p: V3, s: V3, cast = false) =>
    b.box(name, m, { parent, p: [p[0] * sx, p[1], p[2] * sz], s, cast });

  return {
    box,
    wall,
    sill,
    sheer,
    wood,
    counter,
    /** Double bed; `head` is the z direction the pillows point to. */
    bed(x: number, z: number, head: 1 | -1, y = 0) {
      const duvet = mat(`duvet-${(seed + Math.round(x)) & 3}`, {
        color: ["#7e8fa8", "#a8917e", "#8aa089", "#8595ab"][(seed + Math.round(x)) & 3],
        rough: 0.95,
      });
      box("bed", bedBase, [x, y + 0.06, z], [0.76, 0.1, 0.98], true);
      box("mattress", mattress, [x, y + 0.13, z], [0.7, 0.06, 0.94]);
      box("duvet", duvet, [x, y + 0.165, z - head * 0.14], [0.72, 0.035, 0.64]);
      box("pillow", mattress, [x, y + 0.18, z + head * 0.36], [0.6, 0.05, 0.16]);
    },
    wardrobe: (x: number, z: number, w: number, d: number, y = 0) =>
      box("wardrobe", cabinet, [x, y + 0.24, z], [w, 0.48, d], true),
    rug: (x: number, z: number, w: number, d: number, y = 0) => box("rug", rugMat, [x, y + 0.008, z], [w, 0.014, d]),
    /** Sofa with its back to -x, coffee table and TV wall to its +x side. */
    lounge(x: number, z: number, reach: number) {
      box("rug", rugMat, [x + reach / 2, 0.008, z], [reach, 0.014, 1.35]);
      box("sofa", sofa, [x, 0.09, z], [0.4, 0.18, 1.2], true);
      box("sofa-back", sofaDark, [x - 0.17, 0.2, z], [0.09, 0.22, 1.2]);
      for (const k of [-1, 1]) box("sofa-arm", sofaDark, [x, 0.14, z + k * 0.6], [0.4, 0.16, 0.09]);
      box("coffee", wood, [x + reach * 0.42, 0.09, z], [0.32, 0.05, 0.6], true);
      box("tv-unit", wood, [x + reach - 0.1, 0.08, z], [0.2, 0.14, 1.1], true);
      box("tv", screen, [x + reach - 0.06, 0.32, z], [0.04, 0.32, 0.74]);
    },
    armchair(x: number, z: number, y = 0) {
      box("armchair", sofa, [x, y + 0.09, z], [0.36, 0.18, 0.36], true);
      box("armchair-back", sofaDark, [x, y + 0.2, z + 0.15], [0.36, 0.2, 0.07]);
    },
    /** Counter run along a back wall (toward -z), with a fridge at its +x end. */
    kitchen(x: number, z: number, w: number) {
      box("kitchen-run", cabinet, [x - 0.16, 0.11, z], [w - 0.34, 0.22, 0.36], true);
      box("kitchen-top", counter, [x - 0.16, 0.235, z], [w - 0.32, 0.03, 0.39]);
      box("hob", screen, [x - w * 0.22, 0.253, z], [0.34, 0.01, 0.24]);
      box("sink", steel, [x + w * 0.1, 0.253, z], [0.28, 0.01, 0.2]);
      box("fridge", steel, [x + w / 2 - 0.15, 0.27, z], [0.28, 0.54, 0.36], true);
    },
    island(x: number, z: number, w: number) {
      box("island", cabinet, [x, 0.11, z], [w, 0.22, 0.3], true);
      box("island-top", counter, [x, 0.235, z], [w + 0.08, 0.03, 0.38]);
      for (const k of [-0.3, 0.3]) box("stool", wood, [x + k * w, 0.08, z + 0.34], [0.14, 0.16, 0.14]);
    },
    dining(x: number, z: number) {
      box("dining", wood, [x, 0.18, z], [0.56, 0.04, 0.62], true);
      box("dining-leg", wood, [x, 0.08, z], [0.08, 0.16, 0.08]);
      for (const [i, k] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
        box("chair", sofaDark, [x + i * 0.38, 0.09, z + k * 0.16], [0.14, 0.18, 0.16]);
      }
    },
    bathroom(x: number, z: number) {
      box("bath-floor", tile, [x, 0.01, z], [1.12, 0.014, 1.42]);
      box("tub", mattress, [x - 0.3, 0.1, z - 0.2], [0.4, 0.2, 0.9], true);
      box("basin", counter, [x + 0.36, 0.13, z - 0.45], [0.28, 0.26, 0.4], true);
      box("wc", mattress, [x + 0.34, 0.08, z + 0.15], [0.22, 0.16, 0.3], true);
    },
    desk(x: number, z: number, y = 0) {
      box("desk", wood, [x, y + 0.19, z], [0.8, 0.04, 0.36], true);
      for (const k of [-0.34, 0.34]) box("desk-leg", wood, [x + k, y + 0.09, z], [0.05, 0.18, 0.3]);
      box("desk-chair", sofaDark, [x, y + 0.09, z + 0.32], [0.2, 0.18, 0.2]);
    },
    plant(x: number, z: number, y = 0) {
      b.ent("pot", b.cylinder(10), pot, { parent, p: [x * sx, y + 0.08, z * sz], s: [0.14, 0.16, 0.14] });
      b.ent("plant", b.canopy(seed), leaf, { parent, p: [x * sx, y + 0.27, z * sz], s: [0.28, 0.3, 0.28] });
    },
  };
}

/** Regular home; walls are dollhouse height so rooms stay readable from above. */
function buildUnit(k: Kit, { w, d, rooms, walls }: Layout) {
  const H = 0.55;
  const T = 0.06;
  const hw = w / 2;
  const hd = d / 2;
  const wallX = (x0: number, x1: number, z: number) =>
    k.box("wall-x", k.wall, [(x0 + x1) / 2, H / 2, z], [x1 - x0, H, T]);
  const wallZ = (x: number, z0: number, z1: number) =>
    k.box("wall-z", k.wall, [x, H / 2, (z0 + z1) / 2], [T, H, z1 - z0]);
  const room = (name: string) => rooms.find((r) => r.name === name);

  // window wall on the outer facade: sill, pillars and sheer curtains
  k.box("win-sill", k.sill, [0, 0.09, hd], [w, 0.18, T]);
  for (const x of [-hw + 0.2, -1.35, 0.35, hw - 0.2]) k.box("win-pillar", k.wall, [x, H / 2, hd], [0.4, H, T]);
  for (const x of [-2.4, -0.5, 1.6]) k.box("curtain", k.sheer, [x, 0.34, hd - 0.06], [0.8, 0.42, 0.02]);
  // outer side wall, party wall, corridor wall with the entrance gap
  wallZ(-hw, -hd, hd);
  wallZ(hw, -hd, hd);
  wallX(-hw, 0.1, -hd);
  wallX(0.75, hw, -hd);

  for (const [x0, z0, x1, z1] of walls) {
    if (x0 === x1) wallZ(x0, z0, z1);
    else wallX(x0, x1, z0);
  }

  // bedrooms: headboards on the window wall (front) or corridor wall (back)
  for (const r of rooms) {
    if (!r.name.includes("Bedroom")) continue;
    const head = r.z > 0 ? 1 : -1;
    k.rug(r.x, r.z, Math.min(1.3, r.w - 0.3), 1);
    k.bed(r.x - 0.12, head * (hd - 0.62), head);
    k.wardrobe(r.x + r.w / 2 - 0.16, r.z + head * 0.35, 0.2, 0.8);
  }
  if (room("Dressing Room")) {
    k.wardrobe(-2.7, -hd + 0.18, 1.2, 0.24);
    k.desk(-2.8, -0.75);
  }

  k.bathroom(-1.35, -1.2);
  k.kitchen(2.15, -hd + 0.24, 2.5);
  if (room("Bedroom 4")) k.dining(2.15, -0.75);
  else {
    k.island(2.1, -0.95, 1);
    k.dining(0.05, -1);
  }

  const living = room("Living Room")!;
  k.lounge(living.x - living.w / 2 + 0.45, 1.05, living.w - 0.6);
  k.plant(hw - 0.3, hd - 0.28);
}

/* ------------------------------- penthouse ------------------------------- */

const UPPER_Y = 1.07; // top of the mid slab
const PENTHOUSE_W = 6.9;
const PENTHOUSE_D = 8.1;

/** Both levels, without the double-height void and the stairwell. */
const PENTHOUSE_AREA = PENTHOUSE_W * PENTHOUSE_D + 5.7 * 5.65 + 1.2 * 2.45;

const PENTHOUSE_ROOMS: Room[] = [
  span("Double-Height Living", -3.45, 2.25, 1.6, 4.05),
  span("Family Lounge", -3.45, 1, -1.6, 1.2),
  span("Kitchen", -1.2, 2.6, -4.05, -1.95),
  span("Dining", 1, 3.45, -1.95, -0.3),
  span("Foyer", -3.45, -1.2, -4.05, -1.95),
  span("Staircase", 2.25, 3.45, 0, 1.6),
  span("Master Bedroom", -3.45, 0.2, -4.05, -1.6, UPPER_Y),
  span("Bedroom 2", 0.2, 3.45, -4.05, -1.6, UPPER_Y),
  span("Loft Study", -3.45, 2.25, -1.6, 1.6, UPPER_Y),
];

/**
 * Duplex penthouse as a section: the front (+z) is cut open, the living room
 * is double height, and a stair climbs to bedrooms and a loft study above.
 */
function buildPenthouseUnit(k: Kit) {
  const hw = PENTHOUSE_W / 2;
  const hd = PENTHOUSE_D / 2;
  const LOWER_H = 0.97;
  const UPPER_H = 0.93;
  const T = 0.07;

  for (const [y, h] of [[LOWER_H / 2, LOWER_H], [UPPER_Y + UPPER_H / 2, UPPER_H]]) {
    k.box("back", k.wall, [0, y, -hd], [PENTHOUSE_W, h, T]);
    // side walls stop short of the open front so the section reads clearly
    for (const x of [-hw, hw]) k.box("side", k.wall, [x, y, -1.2], [T, h, 5.7]);
  }
  for (const x of [-hw, hw]) k.box("side-sill", k.sill, [x, 0.12, 2.85], [T, 0.24, 2.4]);

  // mid slab with the stairwell and double-height void left open
  k.box("mid-slab", k.wall, [-0.6, 1.02, -1.225], [5.7, 0.1, 5.65], true);
  k.box("mid-slab-b", k.wall, [2.85, 1.02, -2.825], [1.2, 0.1, 2.45], true);
  for (let i = 0; i < 10; i++) {
    k.box("stair", k.wood, [2.85, 0.06 + (i + 1) * 0.1, 1.45 - i * 0.31], [1, 0.06, 0.31], true);
  }
  k.box("rail-front", k.sheer, [-0.6, UPPER_Y + 0.13, 1.58], [5.7, 0.26, 0.03]);
  k.box("rail-stair", k.sheer, [2.27, UPPER_Y + 0.13, 0], [0.03, 0.26, 3.2]);
  k.box("bed-wall", k.wall, [0.2, UPPER_Y + UPPER_H / 2, -2.825], [T, UPPER_H, 2.45]);

  // lower level
  k.kitchen(0.7, -hd + 0.26, 3.2);
  k.island(0.4, -2.7, 1.4);
  k.dining(2.2, -1.1);
  k.wardrobe(-2.9, -hd + 0.2, 1, 0.26);
  k.rug(-1.2, -0.2, 2, 1.6);
  k.armchair(-1.7, 0.1);
  k.armchair(-0.7, 0.1);
  k.lounge(-2.8, 2.75, 3.4);
  k.armchair(1.3, 3.2);
  k.plant(-3.1, 3.7);
  k.plant(3.05, 3.5);

  // upper level
  k.rug(-2, -2.9, 1.7, 1.4, UPPER_Y);
  k.bed(-2, -hd + 0.62, -1, UPPER_Y);
  k.wardrobe(-0.1, -2.9, 0.24, 1.3, UPPER_Y);
  k.bed(1.9, -hd + 0.62, -1, UPPER_Y);
  k.wardrobe(3.25, -2.9, 0.24, 1.2, UPPER_Y);
  k.desk(-2.2, 0.7, UPPER_Y);
  k.armchair(-0.4, 0.5, UPPER_Y);
  k.armchair(0.5, 0.5, UPPER_Y);
  k.plant(1.8, 1.1, UPPER_Y);
}
