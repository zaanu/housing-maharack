"use client";

// flow.life-inspired interior: warm cream, organic shapes, biophilic olive tree,
// matte black fixtures, curved built-in seating, pendant pendants.

import { useState } from "react";
import { Html } from "@react-three/drei";
import type { PublicHome } from "@/lib/types";
import { roomSize, type Layout, type Room } from "@/lib/rooms";

/** A press that travels further than this is an orbit drag, not a click. */
export const DRAG_PX = 8;

// ── Palette ───────────────────────────────────────────────────────────────────
const SAND     = "#F2E6D5";  // warm sand wall
const CREAM    = "#F8F0E3";  // slightly lighter
const WD_LIGHT = "#E0CBAA";  // warm blond floor
const WD_DARK  = "#C4A070";  // slightly darker trim
const ORGANIC  = "#F5EFE5";  // organic seating
const TABLE_W  = "#F0EBE3";  // white rounded table
const KIT_CAB  = "#EDE5D8";  // kitchen cabinet
const COUNTER  = "#D8D0C0";  // stone countertop
const BLACK    = "#2A2A2A";  // matte black fixtures
const GLASS_W  = "#D8EEF8";  // window glass
const CURTAIN  = "#F8F2EC";  // sheer curtain
const GLOW_W   = "#FFF0C8";  // warm pendant glow
const OLV_GRN  = "#6A8A5A";  // olive foliage
const OLV_LT   = "#8AAA72";  // lighter foliage
const OLV_TRK  = "#8A6A48";  // olive trunk
const SHELF_W  = "#EDE8E0";  // floating shelf
const POT_W    = "#D8D0C4";  // pot/planter

type V3 = [number, number, number];
/** Maps the canonical layout into the unit's own corner of the floor. */
type Mirror = (x: number, y: number, z: number) => V3;

function B({ p, s, c, glow = 0, rough = 0.85, metal = 0 }: {
  p: V3; s: V3; c: string; glow?: number; rough?: number; metal?: number;
}) {
  return (
    <mesh position={p} castShadow>
      <boxGeometry args={s} />
      <meshStandardMaterial
        color={c} roughness={rough} metalness={metal}
        emissive={glow > 0 ? c : "#000000"} emissiveIntensity={glow}
      />
    </mesh>
  );
}

function Cyl({ p, r, h, c, rough = 0.7 }: { p: V3; r: number; h: number; c: string; rough?: number }) {
  return (
    <mesh position={p} castShadow>
      <cylinderGeometry args={[r, r * 1.05, h, 14]} />
      <meshStandardMaterial color={c} roughness={rough} />
    </mesh>
  );
}

/** Invisible volume that makes a room hoverable and clickable. */
function RoomZone({ room, M, onHover }: { room: Room; M: Mirror; onHover: (r: Room | null) => void }) {
  return (
    <mesh
      position={M(room.x, 0.3, room.z)}
      onPointerOver={() => onHover(room)}
      onPointerOut={() => onHover(null)}
    >
      <boxGeometry args={[room.w, 0.6, room.d]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}

// ── Olive tree (biophilic statement piece) ────────────────────────────────────
function OliveTree({ p }: { p: V3 }) {
  return (
    <group position={p}>
      {/* main trunk */}
      <Cyl p={[0, 0.3, 0]} r={0.04} h={0.6} c={OLV_TRK} />
      <Cyl p={[0, 0.7, 0]} r={0.03} h={0.4} c={OLV_TRK} />
      {/* side branches */}
      <mesh position={[-0.12, 0.72, 0.05]} rotation={[0, 0, 0.5]} castShadow>
        <cylinderGeometry args={[0.015, 0.025, 0.32, 8]} />
        <meshStandardMaterial color={OLV_TRK} roughness={0.9} />
      </mesh>
      <mesh position={[0.1, 0.68, -0.08]} rotation={[0, 0, -0.4]} castShadow>
        <cylinderGeometry args={[0.012, 0.022, 0.28, 8]} />
        <meshStandardMaterial color={OLV_TRK} roughness={0.9} />
      </mesh>
      {/* foliage clusters */}
      {([
        [0, 0.98, 0, 0.22, OLV_GRN],
        [-0.18, 0.88, 0.06, 0.17, OLV_LT],
        [0.16, 0.85, -0.1, 0.16, OLV_GRN],
        [-0.08, 0.82, -0.16, 0.13, OLV_LT],
        [0.06, 0.92, 0.18, 0.14, OLV_GRN],
        [-0.22, 0.76, -0.04, 0.12, OLV_LT],
      ] as Array<[number, number, number, number, string]>).map(([x, y, z, r, col], i) => (
        <mesh key={i} position={[x, y, z]} castShadow>
          <sphereGeometry args={[r, 10, 8]} />
          <meshStandardMaterial color={col} roughness={1} />
        </mesh>
      ))}
      {/* planter */}
      <Cyl p={[0, 0.07, 0]} r={0.11} h={0.14} c={POT_W} />
    </group>
  );
}

// ── Organic curved sofa (U-shaped approximation) ──────────────────────────────
function OrganicSofa({ cx, cz, w, d, sz }: { cx: number; cz: number; w: number; d: number; sz: 1 | -1 }) {
  const bh = 0.23; // back height
  const sh = 0.14; // seat height
  const aw = 0.1;  // arm width
  return (
    <group position={[cx, 0, cz]}>
      {/* back */}
      <B p={[0, sh + bh / 2, (-d / 2 + aw) * sz]} s={[w - aw * 2, bh, aw * 1.2]} c={ORGANIC} />
      {/* seat */}
      <B p={[0, sh / 2, 0]} s={[w - aw * 2, sh, d - aw]} c={ORGANIC} rough={0.9} />
      {/* left arm */}
      <B p={[(-w / 2 + aw / 2), sh / 2, 0]} s={[aw, sh + bh * 0.6, d]} c={ORGANIC} />
      {/* right arm */}
      <B p={[(w / 2 - aw / 2), sh / 2, 0]} s={[aw, sh + bh * 0.6, d]} c={ORGANIC} />
      {/* cushion seams */}
      {[-w * 0.15, w * 0.15].map((ox, i) => (
        <B key={i} p={[ox, sh + 0.005, 0]} s={[0.012, 0.01, d - aw]} c={SAND} />
      ))}
    </group>
  );
}

// ── Organic coffee table ──────────────────────────────────────────────────────
function OrganicTable({ p }: { p: V3 }) {
  return (
    <group position={p}>
      {/* rounded top — approximate with a squashed box */}
      <B p={[0, 0.16, 0]} s={[0.8, 0.06, 0.55]} c={ORGANIC} rough={0.6} />
      {/* single organic pedestal leg */}
      <B p={[0, 0.08, 0]} s={[0.18, 0.16, 0.18]} c={ORGANIC} rough={0.6} />
      {/* flowers on table */}
      <Cyl p={[0.08, 0.28, 0.04]} r={0.025} h={0.1} c="#C89898" />
      <mesh position={[0.08, 0.34, 0.04]} castShadow>
        <sphereGeometry args={[0.04, 8, 6]} />
        <meshStandardMaterial color="#E8C8C0" roughness={0.9} />
      </mesh>
    </group>
  );
}

// ── LED shelf ─────────────────────────────────────────────────────────────────
function LedShelf({ p, w }: { p: V3; w: number }) {
  return (
    <group position={p}>
      <B p={[0, 0, 0]} s={[w, 0.04, 0.18]} c={SHELF_W} />
      {/* LED strip glow underneath */}
      <B p={[0, -0.03, -0.04]} s={[w * 0.85, 0.015, 0.02]} c={GLOW_W} glow={1.5} />
    </group>
  );
}

// ── Pendant light ─────────────────────────────────────────────────────────────
function Pendant({ p }: { p: V3 }) {
  return (
    <group position={p}>
      <Cyl p={[0, 0, 0]} r={0.006} h={0.35} c={BLACK} />
      <mesh position={[0, -0.18, 0]} castShadow>
        <sphereGeometry args={[0.055, 10, 8]} />
        <meshStandardMaterial color={BLACK} roughness={0.3} metalness={0.6} />
      </mesh>
      <B p={[0, -0.18, 0]} s={[0.03, 0.03, 0.03]} c={GLOW_W} glow={3.5} />
    </group>
  );
}

// ── Large window with sheer curtain ──────────────────────────────────────────
function CurtainWindow({ cx, cz, w, h, sz }: { cx: number; cz: number; w: number; h: number; sz: 1 | -1 }) {
  const frameD = 0.04;
  return (
    <group position={[cx, h / 2, cz]}>
      {/* glass pane */}
      <B p={[0, 0, 0]} s={[w, h, frameD]} c={GLASS_W} rough={0.05} metal={0.1} />
      {/* thin frame */}
      <B p={[0, 0, -frameD / 2 * sz]} s={[w + 0.04, h + 0.04, 0.025]} c={SAND} />
      {/* centre mullion */}
      <B p={[0, 0, -frameD * sz]} s={[0.03, h, 0.03]} c={SAND} />
      {/* sheer curtains (partially pulled) */}
      <B p={[-w * 0.4, -h * 0.05, -frameD * 1.2 * sz]} s={[w * 0.16, h * 0.9, 0.02]} c={CURTAIN} rough={1} />
      <B p={[w * 0.42, -h * 0.06, -frameD * 1.2 * sz]} s={[w * 0.12, h * 0.88, 0.02]} c={CURTAIN} rough={1} />
    </group>
  );
}

// ── flow.life kitchen ────────────────────────────────────────────────────────
function FlowKitchen({ M, x: kx, z: kz, w }: { M: Mirror; x: number; z: number; w: number }) {
  const ctrH = 0.25; // counter height
  const cabH = 0.35;
  const ctrD = 0.32;

  const pos = (x: number, y: number, z: number) => M(kx + x, y, kz + z);

  return (
    <group>
      {/* lower cabinets */}
      <B p={pos(0, ctrH / 2, 0)} s={[w * 0.7, ctrH, ctrD]} c={KIT_CAB} rough={0.7} />
      {/* countertop */}
      <B p={pos(0, ctrH + 0.015, 0)} s={[w * 0.72, 0.03, ctrD + 0.02]} c={COUNTER} rough={0.5} />
      {/* cabinet doors (horizontal pushes) */}
      {[-0.28, 0, 0.28].map((ox, i) => (
        <B key={i} p={pos((ox / 0.28) * w * 0.235, ctrH * 0.5, ctrD / 2 + 0.005)} s={[w * 0.22, ctrH * 0.82, 0.02]} c={KIT_CAB} rough={0.6} />
      ))}
      {/* upper cabinets */}
      <B p={pos(0, ctrH + 0.18 + cabH / 2, -ctrD * 0.05)} s={[w * 0.68, cabH, ctrD * 0.7]} c={KIT_CAB} rough={0.7} />
      {/* LED shelf above upper cabinets */}
      <LedShelf p={pos(0, ctrH + 0.18 + cabH + 0.03, -ctrD * 0.05)} w={w * 0.65} />
      {/* 3 glass jars on shelf */}
      {[-0.2, 0, 0.22].map((ox, i) => (
        <group key={i} position={pos(ox, ctrH + 0.18 + cabH + 0.1, -ctrD * 0.06)}>
          <Cyl p={[0, 0, 0]} r={0.045} h={0.1} c="#D8E8E0" rough={0.1} />
        </group>
      ))}
      {/* matte black sink */}
      <B p={pos(-w * 0.18, ctrH + 0.02, 0)} s={[0.22, 0.04, 0.18]} c={BLACK} rough={0.6} />
      {/* gooseneck faucet */}
      <Cyl p={pos(-w * 0.18, ctrH + 0.12, -ctrD * 0.15)} r={0.012} h={0.14} c={BLACK} />
      <mesh position={pos(-w * 0.18, ctrH + 0.19, ctrD * 0.01)}>
        <torusGeometry args={[0.04, 0.012, 8, 16, Math.PI * 0.8]} />
        <meshStandardMaterial color={BLACK} roughness={0.5} />
      </mesh>
      {/* coffee machine */}
      <B p={pos(w * 0.2, ctrH + 0.1, 0)} s={[0.14, 0.2, 0.14]} c={BLACK} rough={0.3} metal={0.3} />
      <B p={pos(w * 0.2, ctrH + 0.16, ctrD / 2 + 0.01)} s={[0.08, 0.06, 0.02]} c="#1A1A1A" glow={0.3} />
    </group>
  );
}

// ── Furniture by room ────────────────────────────────────────────────────────

function Chair({ p }: { p: V3 }) {
  return <B p={[p[0], p[1] + 0.09, p[2]]} s={[0.24, 0.18, 0.24]} c={BLACK} rough={0.7} />;
}

function Table({ M, x, z, w, d }: { M: Mirror; x: number; z: number; w: number; d: number }) {
  const seats = Math.max(1, Math.round(w / 0.6));
  return (
    <group>
      <B p={M(x, 0.2, z)} s={[w, 0.05, d]} c={TABLE_W} rough={0.5} />
      <B p={M(x, 0.09, z)} s={[w * 0.3, 0.18, d * 0.3]} c={WD_DARK} />
      {Array.from({ length: seats }, (_, i) => x + ((i + 0.5) / seats - 0.5) * w).flatMap((cx) =>
        [-1, 1].map((k) => <Chair key={`${cx}${k}`} p={M(cx, 0, z + k * (d / 2 + 0.2))} />)
      )}
    </group>
  );
}

function Desk({ M, x, z }: { M: Mirror; x: number; z: number }) {
  return (
    <group>
      <B p={M(x, 0.2, z)} s={[1.1, 0.04, 0.5]} c={WD_DARK} rough={0.6} />
      <B p={M(x, 0.1, z)} s={[1, 0.18, 0.06]} c={WD_DARK} />
      <B p={M(x, 0.33, z - 0.12)} s={[0.42, 0.22, 0.03]} c={BLACK} rough={0.3} />
      <Chair p={M(x, 0, z + 0.42)} />
    </group>
  );
}

function BedSet({ M, x, z, w, d, head }: { M: Mirror; x: number; z: number; w: number; d: number; head: 1 | -1 }) {
  return (
    <group>
      <B p={M(x, 0.08, z)} s={[w, 0.16, d]} c={WD_DARK} />
      <B p={M(x, 0.18, z)} s={[w - 0.08, 0.08, d - 0.08]} c={ORGANIC} />
      <B p={M(x, 0.24, z + head * (d / 2 - 0.22))} s={[w - 0.25, 0.06, 0.28]} c="#F0ECE4" />
      <B p={M(x, 0.235, z - head * d * 0.14)} s={[w - 0.04, 0.03, d * 0.6]} c={CREAM} />
      <B p={M(x + w / 2 + 0.2, 0.1, z + head * (d / 2 - 0.2))} s={[0.24, 0.2, 0.24]} c={WD_DARK} rough={0.7} />
    </group>
  );
}

function Furniture({ room, M, sz }: { room: Room; M: Mirror; sz: 1 | -1 }) {
  const { name, x, z, w, d } = room;
  const back = z - d / 2;
  const at = (fx: number, fz: number, y = 0) => M(x + fx * w, y, z + fz * d);

  if (/Bed|Suite|Studio/.test(name)) {
    const head = z > 0 ? 1 : -1;
    const bw = Math.min(1.5, w * 0.55);
    const bd = Math.min(1.8, d * 0.72);
    const studio = name === "Studio Room";
    return (
      <group>
        <BedSet M={M} x={studio ? x - w * 0.3 : x} z={z + head * (d / 2 - bd / 2 - 0.15)} w={bw} d={bd} head={head} />
        {studio && <Lounge M={M} x={x + w * 0.2} z={z} w={w * 0.4} d={d} sz={sz} />}
      </group>
    );
  }
  if (/Living|Lounge/.test(name)) {
    return (
      <group>
        <Lounge M={M} x={x} z={z} w={Math.min(w * 0.7, 5)} d={d} sz={sz} />
        <OliveTree p={at(-0.42, 0.3)} />
        {w > 6 && <OliveTree p={at(0.42, 0.3)} />}
      </group>
    );
  }
  if (/Kitchen|Pantry|Bar/.test(name)) {
    return (
      <group>
        <FlowKitchen M={M} x={x} z={back + 0.26} w={w * 1.2} />
        {d > 2.4 && <Table M={M} x={x} z={z + d * 0.15} w={w * 0.45} d={0.5} />}
      </group>
    );
  }
  if (/Dining|Meeting/.test(name)) return <Table M={M} x={x} z={z} w={w * 0.55} d={Math.min(0.9, d * 0.35)} />;
  if (/Bath|Washroom/.test(name)) {
    return (
      <group>
        <B p={at(-0.22, -0.1, 0.12)} s={[w * 0.34, 0.24, Math.min(1.4, d * 0.65)]} c="#F4F6F6" rough={0.3} />
        <B p={at(0.28, -0.25, 0.14)} s={[w * 0.24, 0.28, 0.5]} c={COUNTER} rough={0.4} />
        <B p={at(0.28, 0.15, 0.09)} s={[0.26, 0.18, 0.36]} c="#F4F6F6" rough={0.3} />
      </group>
    );
  }
  if (name === "Open Workspace") {
    return (
      <group>
        {[-0.33, 0, 0.33].flatMap((fx) => [-0.22, 0.25].map((fz) => <Desk key={`${fx}${fz}`} M={M} x={x + fx * w} z={z + fz * d} />))}
      </group>
    );
  }
  if (/Cabin|Office|Study/.test(name)) {
    return (
      <group>
        <Desk M={M} x={x} z={z} />
        <LedShelf p={at(0, -0.44, 0.5)} w={w * 0.6} />
      </group>
    );
  }
  if (name === "Reception") {
    return (
      <group>
        <B p={at(0, -0.15, 0.2)} s={[w * 0.5, 0.4, 0.4]} c={KIT_CAB} rough={0.6} />
        <B p={at(0, -0.15, 0.41)} s={[w * 0.54, 0.03, 0.46]} c={COUNTER} rough={0.4} />
        <OliveTree p={at(0.38, -0.3)} />
      </group>
    );
  }
  if (name === "Shop Floor") {
    return (
      <group>
        {[-0.28, 0, 0.28].flatMap((fx) =>
          [-0.2, 0.15].map((fz) => (
            <group key={`${fx}${fz}`}>
              <B p={at(fx, fz, 0.14)} s={[1.5, 0.28, 0.9]} c={TABLE_W} rough={0.5} />
              <B p={at(fx, fz, 0.34)} s={[1, 0.12, 0.5]} c={WD_DARK} />
            </group>
          ))
        )}
        <OliveTree p={at(-0.44, 0.42)} />
        <OliveTree p={at(0.44, 0.42)} />
      </group>
    );
  }
  if (name === "Sky Terrace") {
    return (
      <group>
        <OliveTree p={at(-0.38, -0.32)} />
        <OliveTree p={at(0.38, -0.32)} />
        <Table M={M} x={x} z={z} w={1.2} d={0.7} />
      </group>
    );
  }
  // stock and dressing rooms
  return <B p={M(x, 0.3, back + 0.25)} s={[w * 0.8, 0.6, 0.35]} c={KIT_CAB} rough={0.7} />;
}

function Lounge({ M, x, z, w, d, sz }: { M: Mirror; x: number; z: number; w: number; d: number; sz: 1 | -1 }) {
  const [cx, , cz] = M(x, 0, z);
  return (
    <group>
      <OrganicSofa cx={cx} cz={cz} w={w} d={Math.min(d * 0.5, 1.7)} sz={sz} />
      <OrganicTable p={M(x, 0, z + d * 0.33)} />
      <Pendant p={M(x - 0.3, 0.82, z)} />
      <Pendant p={M(x + 0.3, 0.82, z)} />
    </group>
  );
}

// ── Main FlowInterior ────────────────────────────────────────────────────────

/** Furnished cutaway of one unit, built from its room layout. */
export default function FlowInterior({
  home,
  layout,
  sx,
  sz,
  onSelect,
  onHoverChange,
}: {
  home: PublicHome;
  layout: Layout;
  sx: 1 | -1;
  sz: 1 | -1;
  onSelect: () => void;
  onHoverChange: (hovered: boolean) => void;
}) {
  const [hover, setHover] = useState<Room | null>(null);
  const { w, d, rooms, walls } = layout;
  const M: Mirror = (x, y, z) => [x * sx, y, z * sz];
  const H = 0.6;

  return (
    <group
      onClick={(e) => { e.stopPropagation(); if (e.delta <= DRAG_PX) onSelect(); }}
      onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = "pointer"; onHoverChange(true); }}
      onPointerOut={() => { document.body.style.cursor = "auto"; onHoverChange(false); }}
    >
      {/* corridor-side walls, partitions and the window front */}
      <B p={M(0, H / 2, -d / 2 + 0.1)} s={[w - 0.3, H, 0.06]} c={SAND} />
      <B p={M(w / 2 - 0.1, H / 2, 0)} s={[0.06, H, d - 0.3]} c={CREAM} />
      {walls.map(([x0, z0, x1, z1]) => (
        <B
          key={`${x0},${z0},${x1},${z1}`}
          p={M((x0 + x1) / 2, H / 2, (z0 + z1) / 2)}
          s={[Math.max(x1 - x0, 0.06), H, Math.max(z1 - z0, 0.06)]}
          c={CREAM}
        />
      ))}
      <CurtainWindow cx={0} cz={(d / 2 - 0.12) * sz} w={w * 0.7} h={0.5} sz={sz} />

      {/* wood floor */}
      <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[w - 0.3, d - 0.3]} />
        <meshStandardMaterial color={WD_LIGHT} roughness={0.85} />
      </mesh>

      {rooms.map((room) => (
        <group key={room.name}>
          <Furniture room={room} M={M} sz={sz} />
          <RoomZone room={room} M={M} onHover={setHover} />
        </group>
      ))}

      {hover && (
        <Html position={M(hover.x, 1, hover.z)} center zIndexRange={[40, 0]}>
          <div className="pointer-events-none select-none whitespace-nowrap rounded-lg bg-[#2A2420]/90 px-2.5 py-1 text-center shadow-lg backdrop-blur">
            <p className="text-xs font-semibold leading-tight text-white">{hover.name}</p>
            {home.carpetAreaSqFt && (
              <p className="text-[11px] leading-tight text-amber-200">{roomSize(hover, home.carpetAreaSqFt, w * d)}</p>
            )}
          </div>
        </Html>
      )}
    </group>
  );
}
