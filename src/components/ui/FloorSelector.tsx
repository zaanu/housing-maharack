"use client";

import { useEffect, useRef } from "react";
import type { PublicFloor } from "@/lib/types";

export default function FloorSelector({
  floors,
  selectedFloorId,
  onSelect,
  onClear,
}: {
  floors: PublicFloor[];
  selectedFloorId: string | null;
  onSelect: (floor: PublicFloor) => void;
  onClear: () => void;
}) {
  const sorted = [...floors].sort((a, b) => b.number - a.number);
  const activeRef = useRef<HTMLButtonElement>(null);

  // floors are also picked on the canvas, so keep the active one in view
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest" });
  }, [selectedFloorId]);

  return (
    <div className="pointer-events-auto flex max-h-[max(50dvh,calc(100dvh-16rem))] flex-col items-center gap-1 overflow-y-auto rounded-2xl bg-white/85 p-2 shadow-lg backdrop-blur">
      <button
        onClick={onClear}
        className={`mb-1 w-11 shrink-0 rounded-xl px-0 py-2.5 text-[10px] font-semibold uppercase tracking-wide transition ${
          selectedFloorId == null
            ? "bg-slate-900 text-white"
            : "text-slate-600 hover:bg-slate-100"
        }`}
        aria-pressed={selectedFloorId == null}
        title="Full building view"
      >
        All
      </button>
      {sorted.map((floor) => {
        const active = floor.id === selectedFloorId;
        return (
          <button
            key={floor.id}
            ref={active ? activeRef : undefined}
            onClick={() => onSelect(floor)}
            aria-pressed={active}
            title={floor.label}
            className={`relative w-11 shrink-0 rounded-xl py-2 text-sm font-semibold transition ${
              active ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            {floor.penthouse ? "PH" : String(floor.number).padStart(2, "0")}
            {floor.featured && (
              <span
                className={`absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full ${
                  active ? "bg-amber-300" : "bg-amber-400"
                }`}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
