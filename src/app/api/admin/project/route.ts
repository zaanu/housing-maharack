import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/server/auth";
import { getDraft, getPublished, updateDraft, findHome } from "@/server/store";
import { maxHomes } from "@/lib/layout";
import type { Availability, ResidentDisplayMode } from "@/lib/types";

// Admin-only: returns full internal records (including internalResidentReference)
// for editing. This route requires the admin session cookie.

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ draft: getDraft(), published: getPublished() });
}

type PatchOp =
  | { op: "set-mode"; mode: ResidentDisplayMode }
  | {
      op: "update-home";
      homeId: string;
      fields: Partial<{
        publicDisplayName: string;
        showPublicName: boolean;
        configuration: string;
        carpetAreaSqFt: number | null;
        builtUpAreaSqFt: number | null;
        orientation: string;
        availability: Availability;
        meshIds: string[];
        internalResidentReference: string;
        floorPlanFile: null;
        interiorFiles: string[];
      }>;
    }
  | { op: "add-home"; floorId: string }
  | { op: "remove-home"; homeId: string }
  | { op: "add-floor" }
  | { op: "remove-floor"; floorId: string };

const AVAILABILITIES: Availability[] = ["available", "reserved", "sold", "private"];
const MODES: ResidentDisplayMode[] = ["fictional-demo", "approved-display-name", "hidden"];
const LETTERS = ["a", "b", "c", "d"];

function area(value: number | null): number | undefined {
  if (value === null) return undefined;
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) throw new Error("Invalid area");
  return value;
}

export async function PATCH(req: NextRequest) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as PatchOp | null;
  if (!body || !body.op) return NextResponse.json({ error: "Bad request" }, { status: 400 });

  try {
    const draft = updateDraft((d) => {
      switch (body.op) {
        case "set-mode": {
          if (!MODES.includes(body.mode)) throw new Error("Invalid mode");
          d.residentDisplayMode = body.mode;
          break;
        }
        case "update-home": {
          const hit = findHome(d, body.homeId);
          if (!hit) throw new Error("Home not found");
          const f = body.fields ?? {};
          if (typeof f.publicDisplayName === "string") hit.home.publicDisplayName = f.publicDisplayName.slice(0, 80) || undefined;
          if (typeof f.showPublicName === "boolean") hit.home.showPublicName = f.showPublicName;
          if (typeof f.configuration === "string") {
            if (!f.configuration.trim()) throw new Error("Configuration cannot be empty");
            hit.home.configuration = f.configuration.trim().slice(0, 40);
          }
          if (f.carpetAreaSqFt !== undefined) hit.home.carpetAreaSqFt = area(f.carpetAreaSqFt);
          if (f.builtUpAreaSqFt !== undefined) hit.home.builtUpAreaSqFt = area(f.builtUpAreaSqFt);
          if (typeof f.orientation === "string") hit.home.orientation = f.orientation.slice(0, 80) || undefined;
          if (f.availability) {
            if (!AVAILABILITIES.includes(f.availability)) throw new Error("Invalid availability");
            hit.home.availability = f.availability;
          }
          if (Array.isArray(f.meshIds)) hit.home.meshIds = f.meshIds.map((m) => String(m).slice(0, 120));
          if (typeof f.internalResidentReference === "string") {
            hit.home.internalResidentReference = f.internalResidentReference.slice(0, 200) || undefined;
          }
          // images are attached by the upload route; here they can only be removed
          if (f.floorPlanFile === null) hit.home.floorPlanFile = undefined;
          if (Array.isArray(f.interiorFiles)) {
            const keep = f.interiorFiles;
            hit.home.interiorFiles = hit.home.interiorFiles?.filter((name) => keep.includes(name));
          }
          break;
        }
        case "add-home": {
          const floor = d.floors.find((fl) => fl.id === body.floorId);
          if (!floor) throw new Error("Floor not found");
          if (floor.homes.length >= maxHomes(floor)) throw new Error("Floor is full");
          const nn = floor.penthouse ? "ph" : String(floor.number).padStart(2, "0");
          const letter = LETTERS[floor.homes.length];
          floor.homes.push({
            id: `home-${nn}-${letter}`,
            floorId: floor.id,
            homeCode: `${nn}-${letter}`.toUpperCase(),
            showPublicName: false,
            configuration: "2 BHK",
            availability: "available",
            meshIds: [`tower-a__${floor.penthouse ? "penthouse" : `floor-${nn}`}__home-${letter}`],
          });
          break;
        }
        case "add-floor": {
          // a penthouse is a duplex, so it also occupies the level above its number
          const number = Math.max(...d.floors.map((fl) => fl.number + (fl.penthouse ? 1 : 0))) + 1;
          const nn = String(number).padStart(2, "0");
          d.floors.push({
            id: `floor-${nn}`,
            number,
            label: `Floor ${nn}`,
            featured: false,
            homes: [],
          });
          break;
        }
        // Homes and floors come off in the reverse of the order they go on, so
        // letters, floor numbers and the ids built from them stay unique.
        case "remove-home": {
          const hit = findHome(d, body.homeId);
          if (!hit) throw new Error("Home not found");
          if (hit.floor.homes.at(-1) !== hit.home) throw new Error("Only the last home on a floor can be removed");
          hit.floor.homes.pop();
          break;
        }
        case "remove-floor": {
          const floor = d.floors.find((fl) => fl.id === body.floorId);
          if (!floor) throw new Error("Floor not found");
          if (d.floors.some((fl) => fl.number > floor.number)) throw new Error("Only the top floor can be removed");
          if (floor.homes.length > 0) throw new Error("Remove the homes on this floor first");
          d.floors = d.floors.filter((fl) => fl !== floor);
          break;
        }
        default:
          throw new Error("Unknown operation");
      }
    });
    return NextResponse.json({ ok: true, draft });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Update failed" }, { status: 400 });
  }
}
