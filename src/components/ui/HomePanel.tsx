"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { PublicFloor, PublicHome } from "@/lib/types";
import { AVAILABILITY_COLOR, AVAILABILITY_LABEL } from "@/lib/layout";
import { track } from "@/lib/client";
import type { Contact } from "@/lib/contact";
import ContactForm from "./ContactForm";
import FloorPlanSVG from "./FloorPlanSVG";
import Modal from "./Modal";

type ModalKind = "plan" | "interiors" | "request" | "reserve" | null;

const FEE = 30000;
const GST = Math.round(FEE * 0.18);
const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export default function HomePanel({
  home,
  floor,
  tower,
  onClose,
}: {
  home: PublicHome | null;
  floor: PublicFloor | null;
  /** Set on multi-tower projects; commercial towers sell units, not homes. */
  tower?: { towerName: string; towerType: "residential" | "commercial" } | null;
  onClose: () => void;
}) {
  const [modal, setModal] = useState<ModalKind>(null);
  /** Reference of the request just recorded; null while the form is showing. */
  const [reference, setReference] = useState<string | null>(null);
  /** Homes reserved during this visit; the listing itself changes only once the sales desk confirms. */
  const [requested, setRequested] = useState<string[]>([]);
  const panelRef = useRef<HTMLElement>(null);
  /** Counts opened dialogs, so a slow reply cannot confirm a request made in a later one. */
  const dialogId = useRef(0);
  const homeId = home?.id;
  const noun = tower?.towerType === "commercial" ? "unit" : "home";
  /** Unambiguous name for the forms: unit names repeat in every tower. */
  const fullName = [home?.label, tower && floor?.label, tower?.towerName].filter(Boolean).join(", ");

  useEffect(() => {
    if (!homeId) return;
    // bring keyboard and screen-reader users to the panel that just opened
    panelRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // onClose is recreated on every parent render; the home is what matters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [homeId]);

  const open = (kind: Exclude<ModalKind, null>) => {
    if (!home) return;
    dialogId.current++;
    setModal(kind);
    track({
      type:
        kind === "plan"
          ? "floor-plan-viewed"
          : kind === "interiors"
            ? "interiors-viewed"
            : kind === "reserve"
              ? "reserve-opened"
              : "details-requested",
      floorId: home.floorId,
      homeId: home.id,
    });
    setReference(null);
  };

  const submitLead = async (endpoint: "/api/reserve" | "/api/enquiry", contact: Contact): Promise<string | null> => {
    if (!home) return null;
    const sentFrom = dialogId.current;
    if (endpoint === "/api/reserve") {
      track({ type: "reserve-submitted", floorId: home.floorId, homeId: home.id });
    }
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        body: JSON.stringify({ homeId: home.id, contact }),
      });
      const data = await res.json();
      if (!res.ok) return data.error ?? "Could not send your request. Please try again.";
      if (dialogId.current === sentFrom) setReference(data.reference);
      if (endpoint === "/api/reserve") setRequested((ids) => [...ids, home.id]);
      return null;
    } catch {
      return "Network error. Please try again.";
    }
  };

  return (
    <>
      <AnimatePresence>
        {home && floor && (
          <motion.aside
            key={home.id}
            ref={panelRef}
            tabIndex={-1}
            aria-label={home.label}
            initial={{ x: "110%", opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: "110%", opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 28 }}
            className="pointer-events-auto fixed bottom-0 outline-none left-0 right-0 z-30 max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-t-2xl bg-white/95 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl backdrop-blur md:bottom-auto md:left-auto md:right-5 md:top-28 md:max-h-[calc(100dvh-8rem)] md:w-[340px] md:rounded-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold leading-tight text-slate-900">{home.label}</h2>
                <p className="mt-0.5 text-sm text-slate-500">
                  {tower && `${tower.towerName} · `}
                  {floor.label} · <span className="capitalize">{noun}</span> {home.letter}
                </p>
              </div>
              <button onClick={onClose} className="rounded-full p-2.5 text-slate-500 hover:bg-slate-100" aria-label="Close panel">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            <div className="mt-3 border-t border-slate-100 pt-3">
              {home.isPrivate ? (
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-sm font-medium text-slate-700">Private Residence</p>
                  <p className="mt-1 text-sm text-slate-500">
                    Additional details are not publicly displayed.
                  </p>
                </div>
              ) : (
                <>
                  <p className="text-sm font-medium text-slate-800">
                    {home.configuration}
                    {noun === "home" && " Residence"}
                  </p>
                  <dl className="mt-2 space-y-1.5 text-sm">
                    {home.carpetAreaSqFt != null && (
                      <div className="flex justify-between">
                        <dt className="text-slate-500">Carpet Area</dt>
                        <dd className="font-medium text-slate-800">
                          {home.carpetAreaSqFt.toLocaleString("en-IN")} sq. ft.
                        </dd>
                      </div>
                    )}
                    {home.orientation && (
                      <div className="flex justify-between">
                        <dt className="text-slate-500">Orientation</dt>
                        <dd className="font-medium text-slate-800">{home.orientation}</dd>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Price</dt>
                      <dd className="font-medium text-slate-800">On request</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Status</dt>
                      <dd>
                        <span
                          className="rounded-full px-2 py-0.5 text-xs font-semibold text-slate-900"
                          style={{ backgroundColor: AVAILABILITY_COLOR[home.availability] }}
                        >
                          {AVAILABILITY_LABEL[home.availability]}
                        </span>
                      </dd>
                    </div>
                  </dl>
                  <div className="mt-4 grid grid-cols-1 gap-2">
                    {home.availability === "available" &&
                      (requested.includes(home.id) ? (
                        <p className="rounded-xl bg-emerald-50 px-4 py-2.5 text-center text-sm font-semibold text-emerald-800">
                          Reservation requested
                        </p>
                      ) : (
                        <button
                          onClick={() => open("reserve")}
                          className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-600"
                        >
                          Reserve · {inr(FEE)} + taxes
                        </button>
                      ))}
                    <button
                      onClick={() => open("plan")}
                      className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700"
                    >
                      View Floor Plan
                    </button>
                    {home.interiorUrls.length > 0 && (
                      <button
                        onClick={() => open("interiors")}
                        className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
                      >
                        Explore Interiors
                      </button>
                    )}
                    <button
                      onClick={() => open("request")}
                      className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
                    >
                      Request Details
                    </button>
                  </div>
                </>
              )}
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {modal === "plan" && home && floor && (
        <Modal title={`${home.label} — Floor Plan`} onClose={() => setModal(null)}>
          {home.floorPlanUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={home.floorPlanUrl} alt={`${home.label} floor plan`} className="max-h-[70dvh] w-full rounded-xl object-contain" />
          ) : (
            <>
              <FloorPlanSVG floor={floor} selectedHomeId={home.id} />
              <p className="mt-2 text-xs text-slate-500">
                Schematic layout, not to scale.
              </p>
            </>
          )}
        </Modal>
      )}
      {modal === "interiors" && home && (
        <Modal title={`${home.label} — Interiors`} onClose={() => setModal(null)}>
          <div className="grid grid-cols-2 gap-2">
            {home.interiorUrls.map((url, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={url}
                src={url}
                alt={`${home.label} interior ${i + 1}`}
                className="w-full rounded-lg object-cover"
              />
            ))}
          </div>
        </Modal>
      )}
      {modal === "reserve" && home && (
        <Modal title={`Reserve ${home.label}`} onClose={() => setModal(null)}>
          {reference ? (
            <div role="status" className="text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100">
                <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
                  <path d="M4 11.5l5 5L18 6.5" stroke="#059669" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <p className="mt-3 text-sm font-semibold text-slate-900">Reservation request received</p>
              <p className="mt-1 text-sm text-slate-600">
                Reference <span className="font-mono font-semibold">{reference}</span>.
                No payment has been taken. The sales desk will contact you to complete the payment
                of {inr(FEE + GST)}, which is <strong>fully refundable</strong>.
              </p>
            </div>
          ) : (
            <>
              <p className="text-sm text-slate-600">
                Request a reservation for <strong>{fullName}</strong> ({home.configuration}). The
                sales desk will contact you to take the reservation fee, which is{" "}
                <strong>fully refundable</strong> if you choose not to proceed.
              </p>
              <dl className="mt-4 space-y-1.5 rounded-xl bg-slate-50 p-4 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Reservation fee</dt>
                  <dd className="font-medium text-slate-800">{inr(FEE)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">GST (18%)</dt>
                  <dd className="font-medium text-slate-800">{inr(GST)}</dd>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-1.5">
                  <dt className="font-semibold text-slate-800">Total payable</dt>
                  <dd className="font-bold text-slate-900">{inr(FEE + GST)}</dd>
                </div>
              </dl>
              <p className="mt-2 text-xs text-slate-500">
                No payment is taken now. Once paid, the fee holds this {noun} for 30 days.
              </p>
              <ContactForm
                submitLabel="Request reservation"
                onSubmit={(contact) => submitLead("/api/reserve", contact)}
              />
            </>
          )}
        </Modal>
      )}
      {modal === "request" && home && (
        <Modal title="Request Details" onClose={() => setModal(null)}>
          {reference ? (
            <p role="status" className="text-sm text-slate-600">
              Thank you. Your enquiry about <strong>{fullName}</strong> has been recorded with reference{" "}
              <span className="font-mono font-semibold">{reference}</span>. The sales desk will contact you with
              pricing, availability and visit slots.
            </p>
          ) : (
            <>
              <p className="text-sm text-slate-600">
                Ask about pricing, availability and visits for <strong>{fullName}</strong>.
              </p>
              <ContactForm submitLabel="Send enquiry" onSubmit={(contact) => submitLead("/api/enquiry", contact)} />
            </>
          )}
        </Modal>
      )}
    </>
  );
}
