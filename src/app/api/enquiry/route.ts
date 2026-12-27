import { NextRequest, NextResponse } from "next/server";
import { parseContact } from "@/lib/contact";
import { findPublicHome, newReference } from "@/server/leads";
import { appendLog } from "@/server/store";

// "Request Details": records who is asking about which home so the sales desk
// can follow up. Private homes take no enquiries.

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const hit = findPublicHome(body?.homeId);
  if (!hit || hit.home.availability === "private") {
    return NextResponse.json({ error: "Home not found" }, { status: 404 });
  }
  const parsed = parseContact(body?.contact);
  if ("error" in parsed) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const reference = newReference();
  appendLog("enquiries.jsonl", {
    reference,
    project: hit.project,
    homeId: hit.home.id,
    homeCode: hit.home.homeCode,
    floorId: hit.floor.id,
    ...parsed.contact,
  });
  return NextResponse.json({ ok: true, reference });
}
