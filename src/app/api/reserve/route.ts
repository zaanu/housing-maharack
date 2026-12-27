import { NextRequest, NextResponse } from "next/server";
import { parseContact } from "@/lib/contact";
import { findPublicHome, newReference } from "@/server/leads";
import { appendLog } from "@/server/store";

// Reservation request: ₹30,000 fee + 18% GST, fully refundable.
// Records the request server-side; payment capture is completed by the
// sales desk (no payment gateway is wired in this deployment).

const RESERVATION = {
  feeInr: 30000,
  gstRate: 0.18,
} as const;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const hit = findPublicHome(body?.homeId);
  if (!hit) {
    return NextResponse.json({ error: "Home not found" }, { status: 404 });
  }
  if (hit.home.availability !== "available") {
    return NextResponse.json({ error: "This home is not open for reservation" }, { status: 409 });
  }
  const parsed = parseContact(body?.contact);
  if ("error" in parsed) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const gst = Math.round(RESERVATION.feeInr * RESERVATION.gstRate);
  const reference = newReference();
  appendLog("reservations.jsonl", {
    reference,
    project: hit.project,
    homeId: hit.home.id,
    homeCode: hit.home.homeCode,
    floorId: hit.floor.id,
    ...parsed.contact,
    feeInr: RESERVATION.feeInr,
    gstInr: gst,
    totalInr: RESERVATION.feeInr + gst,
    refundable: true,
  });

  return NextResponse.json({
    ok: true,
    reference,
    fee: RESERVATION.feeInr,
    gst,
    total: RESERVATION.feeInr + gst,
  });
}
