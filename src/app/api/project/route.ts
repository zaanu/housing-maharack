import { NextRequest, NextResponse } from "next/server";
import { getDraft, getPublished } from "@/server/store";
import { toPublicProject } from "@/server/public";
import { isAdmin } from "@/server/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  // ?preview=1 lets a logged-in admin see unpublished draft changes.
  const preview = req.nextUrl.searchParams.get("preview") === "1" && (await isAdmin());
  const state = preview ? getDraft() : getPublished();
  const project = toPublicProject(state);
  if (preview) return NextResponse.json({ ...project, preview });
  // new floors at the top have nothing to show visitors until they get homes
  const top = Math.max(...project.floors.filter((f) => f.homes.length > 0).map((f) => f.number));
  return NextResponse.json({ ...project, floors: project.floors.filter((f) => f.number <= top) });
}
