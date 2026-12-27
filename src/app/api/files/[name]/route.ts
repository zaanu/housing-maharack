import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { isAdmin } from "@/server/auth";
import { UPLOADS_DIR, isPublishedFile } from "@/server/store";

// Serves admin-uploaded images. Visitors only get images attached to a
// published, non-private home; a logged-in admin can also see draft images.

const MIME: Record<string, string> = {
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
};

export async function GET(_req: NextRequest, ctx: { params: Promise<{ name: string }> }) {
  const { name } = await ctx.params;
  const published = isPublishedFile(name);
  const filePath = path.join(/* turbopackIgnore: true */ UPLOADS_DIR, path.basename(name));
  if (
    (!published && !(await isAdmin())) ||
    !fs.existsSync(/* turbopackIgnore: true */ filePath) ||
    !fs.statSync(/* turbopackIgnore: true */ filePath).isFile()
  ) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = new Uint8Array(fs.readFileSync(/* turbopackIgnore: true */ filePath));
  return new NextResponse(body, {
    headers: {
      "Content-Type": MIME[path.extname(filePath).toLowerCase()] ?? "application/octet-stream",
      "Cache-Control": published ? "public, max-age=300" : "no-store",
      // uploaded SVGs must not be able to run scripts on this origin
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    },
  });
}
