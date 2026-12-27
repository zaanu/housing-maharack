"use client";

import { Component, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { motion, AnimatePresence, MotionConfig } from "framer-motion";
import type { PublicFloor, PublicHome, PublicProject } from "@/lib/types";
import { installErrorMonitor, track, webglSupported } from "@/lib/client";
import { AVAILABILITY_COLOR, AVAILABILITY_LABEL } from "@/lib/layout";
import type { SceneMode } from "@/scene-pc/theme";
import { detectQuality, type Quality } from "@/scene-pc/quality";
import type { SceneController } from "./PlayCanvasScene";
import FloorSelector from "./ui/FloorSelector";
import HomePanel from "./ui/HomePanel";
import FloorPlanSVG from "./ui/FloorPlanSVG";
import Modal from "./ui/Modal";

const PlayCanvasScene = dynamic(() => import("./PlayCanvasScene"), { ssr: false });

const STAGES = ["Project View", "Building Slice", "Floor Selection", "Home Selection", "Home Details"];

class SceneErrorBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error) {
    fetch("/api/monitor", {
      method: "POST",
      body: JSON.stringify({ message: `Scene crash: ${error.message}`, stack: error.stack, url: location.href }),
    }).catch(() => {});
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

const MODE_LABEL: Record<SceneMode, string> = { day: "Day", dusk: "Dusk", night: "Night" };
const QUALITY_LABEL: Record<Quality, string> = {
  ultra: "Ultra",
  high: "High",
  balanced: "Balanced",
  performance: "Performance",
};
const VIEWPOINTS: { key: "aerial" | "pool" | "entrance" | "podium"; label: string }[] = [
  { key: "aerial", label: "Aerial" },
  { key: "pool", label: "Pool" },
  { key: "entrance", label: "Entrance" },
  { key: "podium", label: "Podium" },
];

function ModeSwitch({ mode, onChange }: { mode: SceneMode; onChange: (m: SceneMode) => void }) {
  return (
    <div className="pointer-events-auto flex items-center gap-0.5 rounded-full bg-white/85 p-1 shadow backdrop-blur">
      {(Object.keys(MODE_LABEL) as SceneMode[]).map((m) => (
        <button
          key={m}
          aria-pressed={mode === m}
          onClick={() => onChange(m)}
          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
            mode === m ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"
          }`}
        >
          {MODE_LABEL[m]}
        </button>
      ))}
    </div>
  );
}

function Legend() {
  return (
    <div className="pointer-events-auto flex flex-wrap items-center gap-x-3 gap-y-1 rounded-full bg-white/85 px-3.5 py-1.5 text-[11px] font-medium text-slate-700 shadow backdrop-blur">
      {(["available", "reserved", "sold", "private"] as const).map((k) => (
        <span key={k} className="flex items-center gap-1.5 capitalize">
          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: AVAILABILITY_COLOR[k] }} />
          {k}
        </span>
      ))}
    </div>
  );
}

function HelpOverlay({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Exploring Maharack Heights" onClose={onClose}>
      <ul className="space-y-2 text-sm text-slate-600">
        <li><strong className="text-slate-800">Rotate</strong> — drag (one finger)</li>
        <li><strong className="text-slate-800">Pan</strong> — right-drag or two-finger drag</li>
        <li><strong className="text-slate-800">Zoom</strong> — scroll or pinch</li>
        <li><strong className="text-slate-800">Slice the tower</strong> — tap any floor, or use the floor selector</li>
        <li><strong className="text-slate-800">Inspect a home</strong> — tap a home on the open floor</li>
        <li><strong className="text-slate-800">Amenities</strong> — tap or hover the pool, gym or playground for details</li>
      </ul>
      <button
        onClick={onClose}
        className="mt-5 w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700"
      >
        Start exploring
      </button>
    </Modal>
  );
}

export default function Experience() {
  const [project, setProject] = useState<PublicProject | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [use3D, setUse3D] = useState(true);
  const [sceneReady, setSceneReady] = useState(false);
  const [selectedFloorId, setSelectedFloorId] = useState<string | null>(null);
  const [selectedHomeId, setSelectedHomeId] = useState<string | null>(null);
  const [previewRequested, setPreviewRequested] = useState(false);
  const [sceneMode, setSceneMode] = useState<SceneMode>("dusk");
  const [quality, setQuality] = useState<Quality | "auto">("auto");
  const [progress, setProgress] = useState<{ loaded: number; total: number }>({ loaded: 0, total: 0 });
  const [showHelp, setShowHelp] = useState(false);
  const [fullscreenOk, setFullscreenOk] = useState(false);
  const controllerRef = useRef<SceneController | null>(null);
  const shellRef = useRef<HTMLElement>(null);

  useEffect(() => {
    installErrorMonitor();
    if (!webglSupported()) setUse3D(false);
    setQuality(detectQuality());
    setFullscreenOk(document.fullscreenEnabled ?? false);
    const preview = new URLSearchParams(location.search).get("preview") === "1";
    setPreviewRequested(preview);
    fetch(`/api/project${preview ? "?preview=1" : ""}`)
      .then((r) => {
        if (!r.ok) throw new Error(`Project request failed: ${r.status}`);
        return r.json();
      })
      .then(setProject)
      .catch(() => setLoadError(true));
  }, []);

  const floors = useMemo(() => project?.floors ?? [], [project]);
  const selectedFloor = floors.find((f) => f.id === selectedFloorId) ?? null;
  const selectedHome = selectedFloor?.homes.find((h) => h.id === selectedHomeId) ?? null;

  // opening a floor slices the building, which leaves picking a home as the next step
  const stageIndex = selectedHome ? 4 : selectedFloor ? 3 : 0;

  const selectFloor = (floor: PublicFloor) => {
    setSelectedFloorId(floor.id);
    setSelectedHomeId(null);
    track({ type: "floor-selected", floorId: floor.id });
  };
  const selectHome = (home: PublicHome) => {
    setSelectedFloorId(home.floorId);
    setSelectedHomeId(home.id);
    track({ type: "home-selected", floorId: home.floorId, homeId: home.id });
  };
  const clearAll = () => {
    setSelectedFloorId(null);
    setSelectedHomeId(null);
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void shellRef.current?.requestFullscreen?.();
  };

  const loading = !project || (use3D && !sceneReady);
  const streaming = sceneReady && progress.total > 0 && progress.loaded < progress.total;

  return (
    <MotionConfig reducedMotion="user">
    <main ref={shellRef} className="relative h-dvh w-full overflow-hidden bg-[#241a3e]">
      {/* 3D scene or 2D fallback */}
      {project && use3D && (
        <SceneErrorBoundary onError={() => setUse3D(false)}>
          <div className="absolute inset-0">
            <PlayCanvasScene
              floors={floors}
              selectedFloor={selectedFloor}
              selectedHomeId={selectedHomeId}
              mode={sceneMode}
              quality={quality}
              onSelectFloor={selectFloor}
              onSelectHome={selectHome}
              onClearSelection={() => setSelectedHomeId(null)}
              onReady={() => setSceneReady(true)}
              onProgress={(loaded, total) => setProgress({ loaded, total })}
              onController={(c) => (controllerRef.current = c)}
              onBootError={() => setUse3D(false)}
            />
          </div>
        </SceneErrorBoundary>
      )}
      {project && !use3D && (
        <div className="absolute inset-0 overflow-y-auto px-4 pb-40 pt-40 md:px-8">
          <div className="mx-auto max-w-2xl">
            <p className="mb-3 rounded-xl bg-amber-50 px-4 py-2 text-xs text-amber-800">
              3D view is unavailable on this device — showing the 2D floor plan explorer instead.
            </p>
            {selectedFloor ? (
              <div className="rounded-2xl bg-white p-4 shadow">
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="font-semibold text-slate-900">{selectedFloor.label}</h2>
                  <button onClick={clearAll} className="text-sm text-slate-500 underline">
                    All floors
                  </button>
                </div>
                <FloorPlanSVG floor={selectedFloor} selectedHomeId={selectedHomeId} onSelect={selectHome} />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {[...floors]
                  .sort((a, b) => b.number - a.number)
                  .map((f) => (
                    <button
                      key={f.id}
                      onClick={() => selectFloor(f)}
                      className="rounded-xl bg-white px-4 py-3 text-left shadow transition hover:shadow-md"
                    >
                      <span className="block font-semibold text-slate-900">{f.label}</span>
                      <span className="text-xs text-slate-500">
                        {f.homes.length} homes{f.featured ? " · featured" : ""}
                      </span>
                    </button>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* texture streaming progress */}
      {streaming && (
        <div className="absolute left-0 right-0 top-0 z-30 h-0.5 bg-white/10">
          <div
            className="h-full bg-amber-400/90 transition-[width] duration-500"
            style={{ width: `${Math.round((progress.loaded / progress.total) * 100)}%` }}
          />
        </div>
      )}

      {/* header */}
      <header className="pointer-events-none absolute left-0 right-0 top-0 z-20 flex flex-col gap-2 p-4 md:p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col items-start gap-2">
            <div className="pointer-events-auto rounded-2xl bg-white/85 px-4 py-2.5 shadow backdrop-blur">
              <h1 className="text-base font-bold leading-tight text-slate-900 md:text-lg">
                {project?.projectName ?? "Maharack Heights"}
              </h1>
              <p className="text-xs text-slate-600">
                {project?.towerName ?? "Tower A"} · Interactive Digital Twin
                {project?.preview && <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-800">PREVIEW</span>}
                {previewRequested && project && !project.preview && (
                  <a href="/admin/homes" className="ml-2 font-semibold text-amber-800 underline">
                    Sign in to preview the draft
                  </a>
                )}
              </p>
            </div>
            <nav className="hidden lg:block">
              <ol className="pointer-events-auto inline-flex items-center gap-1 rounded-full bg-white/95 px-3.5 py-1.5 text-[11px] shadow backdrop-blur">
                {STAGES.map((s, i) => (
                  <li key={s} aria-current={i === stageIndex ? "step" : undefined} className="flex items-center gap-1">
                    {i > 0 && <span className="text-slate-300">→</span>}
                    <span className={i <= stageIndex ? "font-semibold text-slate-900" : "text-slate-500"}>{s}</span>
                  </li>
                ))}
              </ol>
            </nav>
          </div>
          {/* phones stack these; wider screens use two rows, clear of the home panel */}
          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-2">
              <div className="hidden sm:block">
                <Legend />
              </div>
              <a
                href="/vastu-heights"
                className="pointer-events-auto rounded-full bg-[#2A2420]/90 px-3.5 py-1.5 text-[11px] font-semibold text-amber-200 shadow backdrop-blur hover:bg-[#2A2420] hover:text-amber-100 transition-colors"
              >
                Vastu Heights →
              </a>
            </div>
            <div className="flex flex-col items-end gap-2 md:flex-row md:items-center">
              {use3D && <ModeSwitch mode={sceneMode} onChange={setSceneMode} />}
              {use3D && (
                <div className="pointer-events-auto flex items-center gap-1.5">
                  <select
                    value={quality}
                    onChange={(e) => setQuality(e.target.value as Quality)}
                    aria-label="Render quality"
                    className="rounded-full bg-white/85 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 shadow backdrop-blur"
                  >
                    {quality === "auto" && <option value="auto">Auto</option>}
                    {(Object.keys(QUALITY_LABEL) as Quality[]).map((q) => (
                      <option key={q} value={q}>
                        {QUALITY_LABEL[q]}
                      </option>
                    ))}
                  </select>
                  {fullscreenOk && (
                    <button
                      onClick={toggleFullscreen}
                      aria-label="Toggle fullscreen"
                      title="Fullscreen"
                      className="rounded-full bg-white/85 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 shadow backdrop-blur hover:text-slate-900"
                    >
                      ⛶
                    </button>
                  )}
                  <button
                    onClick={() => setShowHelp(true)}
                    aria-label="Help"
                    title="Help"
                    className="rounded-full bg-white/85 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 shadow backdrop-blur hover:text-slate-900"
                  >
                    ?
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* floor selector */}
      {project && use3D && (
        <div className="absolute left-3 top-1/2 z-20 -translate-y-1/2 md:left-5">
          <FloorSelector
            floors={floors}
            selectedFloorId={selectedFloorId}
            onSelect={selectFloor}
            onClear={clearAll}
          />
        </div>
      )}

      {/* the open floor's homes live on the canvas; this list, visible only
          while focused, is the keyboard and screen-reader route to them */}
      {use3D && selectedFloor && (
        <div
          role="group"
          aria-label={`Homes on ${selectedFloor.label}`}
          className="sr-only focus-within:not-sr-only focus-within:absolute focus-within:left-24 focus-within:top-1/2 focus-within:z-20 focus-within:flex focus-within:-translate-y-1/2 focus-within:flex-col focus-within:gap-1 focus-within:rounded-2xl focus-within:bg-white/95 focus-within:p-2 focus-within:shadow-lg"
        >
          {selectedFloor.homes.map((h) => (
            <button
              key={h.id}
              onClick={() => selectHome(h)}
              aria-pressed={h.id === selectedHomeId}
              className="rounded-xl px-3 py-2 text-left text-sm font-semibold text-slate-800 hover:bg-slate-100"
            >
              {h.homeCode} · {h.label}, {AVAILABILITY_LABEL[h.availability]}
            </button>
          ))}
        </div>
      )}

      {/* phones have no room for the legend in the header */}
      {selectedFloor && !selectedHome && (
        <div className="pointer-events-none absolute bottom-[calc(max(1.25rem,env(safe-area-inset-bottom))+5.5rem)] left-1/2 z-20 -translate-x-1/2 whitespace-nowrap sm:hidden">
          <Legend />
        </div>
      )}

      {/* viewpoint presets + reset */}
      {use3D && sceneReady && (
        <div className="absolute bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-4 z-20 flex flex-col items-end gap-1.5 md:right-5">
          <div className="pointer-events-auto flex items-center gap-0.5 rounded-full bg-white/85 p-1 shadow backdrop-blur">
            {VIEWPOINTS.map((v) => (
              <button
                key={v.key}
                onClick={() => {
                  clearAll();
                  controllerRef.current?.preset(v.key);
                }}
                className="rounded-full px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition-colors hover:bg-slate-900 hover:text-white"
              >
                {v.label}
              </button>
            ))}
            <button
              onClick={() => {
                clearAll();
                controllerRef.current?.reset();
              }}
              aria-label="Reset camera"
              title="Reset view"
              className="rounded-full px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition-colors hover:bg-slate-900 hover:text-white"
            >
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M3 8a5 5 0 1 0 1.6-3.7M3 2v3h3" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* hint */}
      <AnimatePresence>
        {project && !selectedHome && (
          <motion.p
            key={selectedFloor ? "floor" : "building"}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="pointer-events-none absolute bottom-[calc(max(1.25rem,env(safe-area-inset-bottom))+3rem)] left-1/2 z-20 lg:bottom-[max(1.25rem,env(safe-area-inset-bottom))] -translate-x-1/2 whitespace-nowrap rounded-full bg-slate-900/85 px-4 py-2 text-xs font-medium text-white shadow-lg backdrop-blur"
          >
            {selectedFloor
              ? "Tap a home to view its details"
              : use3D
                ? "Drag to rotate · pinch or scroll to zoom · tap a floor to slice"
                : "Select a floor to view its plan"}
          </motion.p>
        )}
      </AnimatePresence>

      {/* home details */}
      <HomePanel home={selectedHome} floor={selectedFloor} onClose={() => setSelectedHomeId(null)} />

      {/* help overlay */}
      {showHelp && <HelpOverlay onClose={() => setShowHelp(false)} />}

      {/* loading / error overlay */}
      <AnimatePresence>
        {loading && (
          <motion.div
            className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-[#0f172a]"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.5 } }}
          >
            {loadError ? (
              <p className="px-6 text-center text-sm text-slate-300">
                Could not load project data. Please refresh the page.
              </p>
            ) : (
              <>
                <div className="h-10 w-10 animate-spin rounded-full border-[3px] border-slate-600 border-t-white" />
                <div className="text-center">
                  <p className="text-lg font-semibold text-white">Maharack Heights</p>
                  <p className="mt-1 text-xs uppercase tracking-[0.2em] text-slate-400">
                    Preparing building view
                  </p>
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </main>
    </MotionConfig>
  );
}
