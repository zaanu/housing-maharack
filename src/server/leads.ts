import "server-only";
import crypto from "node:crypto";
import { findHome, getPublished } from "./store";
import { findVastuHome, getVastuProject } from "./vastuStore";

/** Looks a home up across both projects (Maharack Heights, Vastu Heights). */
export function findPublicHome(homeId: unknown) {
  if (typeof homeId !== "string" || !homeId) return null;
  const heights = getPublished();
  const hit = findHome(heights, homeId);
  if (hit) return { ...hit, project: heights.projectName };
  const vastu = getVastuProject();
  const vastuHit = findVastuHome(vastu, homeId);
  // unit codes repeat in every tower, so the tower is part of the project name
  return vastuHit ? { ...vastuHit, project: `${vastu.projectName}, ${vastuHit.building.towerName}` } : null;
}

export function newReference(): string {
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `MH-${Date.now().toString(36).toUpperCase()}-${suffix}`;
}
