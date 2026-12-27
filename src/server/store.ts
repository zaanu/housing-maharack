import "server-only";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DATA_DIR } from "./dataDir";
import { seedProject, type ProjectState, type Floor, type Home } from "./data";

// Draft/published store persisted to data/store.json on the server's disk.
// Public APIs read `published`; admin edits accumulate in `draft` until publish.

type StoreShape = {
  published: ProjectState;
  draft: ProjectState;
};

const STORE_FILE = path.join(DATA_DIR, "store.json");
export const UPLOADS_DIR = path.join(DATA_DIR, "uploads");

let cache: StoreShape | null = null;

function load(): StoreShape {
  if (cache) return cache;
  try {
    cache = JSON.parse(fs.readFileSync(STORE_FILE, "utf8")) as StoreShape;
  } catch (e) {
    // Seed only when there is no store yet. An unreadable store must fail
    // loudly: reseeding here would overwrite the admin's data.
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    const seed = seedProject();
    cache = { published: seed, draft: structuredClone(seed) };
    save();
  }
  return cache!;
}

function save() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  // write-then-rename so a crash mid-write cannot truncate the store
  const tmp = `${STORE_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(cache, null, 2));
  fs.renameSync(tmp, STORE_FILE);
}

export function getPublished(): ProjectState {
  return load().published;
}

export function getDraft(): ProjectState {
  return load().draft;
}

export function updateDraft(mutate: (draft: ProjectState) => void): ProjectState {
  const store = load();
  // mutate a copy so a rejected edit leaves the draft untouched
  const next = structuredClone(store.draft);
  mutate(next);
  store.draft = next;
  save();
  return store.draft;
}

export function publishDraft(): ProjectState {
  const store = load();
  store.published = structuredClone(store.draft);
  save();
  return store.published;
}

export function discardDraft(): ProjectState {
  const store = load();
  store.draft = structuredClone(store.published);
  save();
  return store.draft;
}

export function findHome(state: ProjectState, homeId: string): { floor: Floor; home: Home } | null {
  for (const floor of state.floors) {
    const home = floor.homes.find((h) => h.id === homeId);
    if (home) return { floor, home };
  }
  return null;
}

// --- uploaded assets -------------------------------------------------------

const IMAGE_EXTENSIONS = [".webp", ".png", ".jpg", ".jpeg", ".svg"];

/** Writes the image under a fresh name and attaches it to the draft home. */
/** Checks the leading bytes, so a renamed file cannot become a broken image. */
function looksLikeImage(ext: string, bytes: Buffer): boolean {
  if (ext === ".svg") return bytes.toString("utf8", 0, 4096).includes("<svg");
  if (ext === ".png") return bytes.toString("latin1", 1, 4) === "PNG";
  if (ext === ".webp") return bytes.toString("latin1", 8, 12) === "WEBP";
  return bytes[0] === 0xff && bytes[1] === 0xd8; // jpeg
}

export function saveUpload(kind: "floor-plan" | "interior", homeId: string, fileName: string, bytes: Buffer): ProjectState {
  const ext = path.extname(fileName).toLowerCase();
  if (!IMAGE_EXTENSIONS.includes(ext)) throw new Error("Unsupported image type");
  if (!looksLikeImage(ext, bytes)) throw new Error("This file is not a valid image");
  const name = `${homeId}-${kind}-${crypto.randomBytes(6).toString("hex")}${ext}`;
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  fs.writeFileSync(path.join(UPLOADS_DIR, name), bytes);
  return updateDraft((d) => {
    const home = findHome(d, homeId)!.home;
    if (kind === "floor-plan") home.floorPlanFile = name;
    else home.interiorFiles = [...(home.interiorFiles ?? []), name];
  });
}

/** True when a published, non-private home shows this image. */
export function isPublishedFile(name: string): boolean {
  return getPublished().floors.some((f) =>
    f.homes.some(
      (h) => h.availability !== "private" && (h.floorPlanFile === name || h.interiorFiles?.includes(name))
    )
  );
}

// --- logs (error monitoring + analytics) -----------------------------------

const MAX_LOG_BYTES = 5 * 1024 * 1024;

type LogFile = "analytics.jsonl" | "errors.jsonl" | "reservations.jsonl" | "enquiries.jsonl";

export function appendLog(file: LogFile, entry: object): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const target = path.join(DATA_DIR, file);
  // Anyone can post to the error and analytics logs, so cap them (one old file
  // is kept). Reservations and enquiries are never rotated.
  if (file === "errors.jsonl" || file === "analytics.jsonl") {
    const size = fs.statSync(target, { throwIfNoEntry: false })?.size ?? 0;
    if (size > MAX_LOG_BYTES) fs.renameSync(target, `${target}.1`);
  }
  fs.appendFileSync(
    target,
    JSON.stringify({ ts: new Date().toISOString(), ...entry }) + "\n"
  );
}

export function readLogTail(file: LogFile, n = 500): object[] {
  const p = path.join(DATA_DIR, file);
  if (!fs.existsSync(p)) return [];
  return fs
    .readFileSync(p, "utf8")
    .trim()
    .split("\n")
    .slice(-n)
    .map((l) => {
      try {
        return JSON.parse(l);
      } catch {
        return null;
      }
    })
    .filter(Boolean) as object[];
}
