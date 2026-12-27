"use client";

// Admin console — not linked from public navigation. Requires ADMIN_PASSWORD
// (server env). This page is the only place internal records are visible,
// and only after authentication.

import { useCallback, useEffect, useRef, useState } from "react";
import { maxHomes } from "@/lib/layout";
import type { Availability, ResidentDisplayMode } from "@/lib/types";

type AdminHome = {
  id: string;
  floorId: string;
  homeCode: string;
  publicDisplayName?: string;
  internalResidentReference?: string;
  showPublicName: boolean;
  configuration: string;
  carpetAreaSqFt?: number;
  orientation?: string;
  availability: Availability;
  meshIds: string[];
  floorPlanFile?: string;
  interiorFiles?: string[];
};

type AdminFloor = { id: string; number: number; label: string; featured: boolean; penthouse?: boolean; homes: AdminHome[] };
type AdminProject = { projectName: string; residentDisplayMode: ResidentDisplayMode; floors: AdminFloor[] };

type Lead = {
  ts: string;
  reference: string;
  project?: string;
  homeCode: string;
  name?: string;
  phone?: string;
  email?: string;
};
type Logs = { analytics: object[]; errors: object[]; reservations: Lead[]; enquiries: Lead[] };

const MODES: ResidentDisplayMode[] = ["fictional-demo", "approved-display-name", "hidden"];
const AVAILABILITIES: Availability[] = ["available", "reserved", "sold", "private"];

export default function AdminClient() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [draft, setDraft] = useState<AdminProject | null>(null);
  const [status, setStatus] = useState("");
  /** Bumped on discard so the uncontrolled inputs remount with fresh values. */
  const [revision, setRevision] = useState(0);
  const [logs, setLogs] = useState<Logs | null>(null);

  const [loadError, setLoadError] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/project");
      if (res.status === 401) {
        setAuthed(false);
        return;
      }
      if (!res.ok) throw new Error();
      const data = await res.json();
      setDraft(data.draft);
      setAuthed(true);
      const logsRes = await fetch("/api/admin/logs");
      if (logsRes.ok) setLogs(await logsRes.json());
    } catch {
      setLoadError(true);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const flashTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const flash = (msg: string, ms = 2500) => {
    setStatus(msg);
    clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setStatus(""), ms);
  };

  /** Sends a change and reports the outcome; resolves to true when it worked. */
  const send = async (url: string, init: RequestInit, done: string): Promise<boolean> => {
    try {
      const res = await fetch(url, init);
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ?? `the server answered ${res.status}`);
      if (data?.draft) setDraft(data.draft);
      flash(done);
      return true;
    } catch (e) {
      const reason = e instanceof TypeError ? "no connection" : (e as Error).message;
      flash(`Not saved: ${reason}`, 8000);
      return false;
    }
  };

  /** The latest field save. Clicking Publish also leaves the field being edited, so both start together. */
  const lastSave = useRef(Promise.resolve(true));
  const patch = (body: object) =>
    (lastSave.current = send("/api/admin/project", { method: "PATCH", body: JSON.stringify(body) }, "Saved to draft"));

  const publish = async () => {
    const saved = await lastSave.current;
    lastSave.current = Promise.resolve(true);
    if (saved) await send("/api/admin/publish", { method: "POST" }, "Published");
    else flash("Not published: your last change was not saved. Correct it, or press Publish again to go live without it.", 8000);
  };

  const updateHome = (homeId: string, fields: object) => patch({ op: "update-home", homeId, fields });

  const upload = async (kind: "floor-plan" | "interior", homeId: string, file: File) => {
    const form = new FormData();
    form.set("kind", kind);
    form.set("homeId", homeId);
    form.set("file", file);
    await send("/api/admin/upload", { method: "POST", body: form }, "Uploaded to draft");
  };

  /** Uploads the chosen file, then clears the input so it can be picked again. */
  const onFile = (kind: "floor-plan" | "interior", homeId: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) upload(kind, homeId, file);
  };

  const login = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    const res = await fetch("/api/admin/login", {
      method: "POST",
      body: JSON.stringify({ password }),
    }).catch(() => null);
    if (res?.ok) {
      setPassword("");
      refresh();
    } else if (res?.status === 401) {
      setLoginError("Invalid password");
    } else {
      setLoginError(res?.status === 429 ? "Too many attempts. Wait a minute and try again." : "Could not sign in. Please try again.");
    }
  };

  if (loadError) {
    return (
      <main className="flex min-h-dvh items-center justify-center text-sm text-slate-600">
        Could not load the console. Please refresh the page.
      </main>
    );
  }

  if (authed === null) {
    return <main className="flex min-h-dvh items-center justify-center text-sm text-slate-500">Loading…</main>;
  }

  if (!authed) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-slate-100 p-4">
        <form onSubmit={login} className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-lg">
          <h1 className="text-lg font-semibold text-slate-900">Admin Console</h1>
          <p className="mt-1 text-sm text-slate-500">Maharack Heights — homes configuration</p>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Admin password"
            aria-label="Admin password"
            autoComplete="current-password"
            className="mt-4 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-500"
          />
          {loginError && <p className="mt-2 text-sm text-red-600">{loginError}</p>}
          <button className="mt-4 w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700">
            Sign in
          </button>
        </form>
      </main>
    );
  }

  const topFloor = Math.max(...(draft?.floors ?? []).map((f) => f.number));

  return (
    <main className="min-h-dvh bg-slate-100 p-4 md:p-8">
      <div className="mx-auto max-w-5xl">
        <header className="sticky top-0 z-40 -mx-4 mb-6 flex flex-wrap items-center justify-between gap-3 bg-slate-100/95 px-4 py-3 backdrop-blur">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Homes Admin</h1>
            <p className="text-sm text-slate-600">
              Maharack Heights. Each field saves to a draft when you leave it. Preview, then publish.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/?preview=1"
              target="_blank"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Preview draft ↗
            </a>
            <button
              onClick={publish}
              className="rounded-xl bg-emerald-700 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-600"
            >
              Publish
            </button>
            <button
              onClick={async () => {
                if (!confirm("Discard every change made since the last publish?")) return;
                if (!(await send("/api/admin/publish", { method: "DELETE" }, "Draft discarded"))) return;
                await refresh();
                setRevision((r) => r + 1);
              }}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Discard draft
            </button>
            <button
              onClick={async () => {
                if (await send("/api/admin/logout", { method: "POST" }, "Signed out")) setAuthed(false);
              }}
              className="rounded-xl px-3 py-2 text-sm text-slate-600 hover:bg-slate-200"
            >
              Sign out
            </button>
          </div>
        </header>

        {status && (
          <p className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-sm text-white shadow-lg">
            {status}
          </p>
        )}

        {logs && <Leads logs={logs} />}

        <section className="mb-6 rounded-2xl bg-white p-4 shadow">
          <h2 className="font-semibold text-slate-900">Resident display mode</h2>
          <p className="mt-1 text-xs text-slate-500">
            fictional-demo and approved-display-name: show the names ticked below · hidden: generic “Home
            A/B/C” labels everywhere. Private homes never show a name.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {MODES.map((m) => (
              <button
                key={m}
                onClick={() => patch({ op: "set-mode", mode: m })}
                className={`rounded-xl px-3 py-1.5 text-sm font-medium ${
                  draft?.residentDisplayMode === m
                    ? "bg-slate-900 text-white"
                    : "border border-slate-200 text-slate-700 hover:bg-slate-50"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </section>

        <div className="mb-4 flex justify-end">
          <button
            onClick={() => patch({ op: "add-floor" })}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            + Add floor
          </button>
        </div>

        {draft &&
          [...draft.floors]
            .sort((a, b) => b.number - a.number)
            .map((floor) => (
              <section key={`${floor.id}-${revision}`} className="mb-4 rounded-2xl bg-white p-4 shadow">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="font-semibold text-slate-900">
                    {floor.label}
                    {floor.featured && <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-800">featured</span>}
                  </h2>
                  <div className="flex gap-2">
                    {floor.homes.length === 0 && floor.number === topFloor && (
                      <button
                        onClick={() => patch({ op: "remove-floor", floorId: floor.id })}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
                      >
                        Remove floor
                      </button>
                    )}
                    {floor.homes.length < maxHomes(floor) && (
                      <button
                        onClick={() => patch({ op: "add-home", floorId: floor.id })}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        + Add home
                      </button>
                    )}
                  </div>
                </div>
                <div className="space-y-3">
                  {floor.homes.map((home) => (
                    <div
                      key={home.id}
                      onKeyDown={(e) => {
                        // Enter saves, by leaving the field
                        if (e.key === "Enter" && e.target instanceof HTMLInputElement) e.target.blur();
                      }}
                      className="rounded-xl border border-slate-200 p-3"
                    >
                      <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
                        <label className="text-xs text-slate-500">
                          Home code
                          <input disabled value={home.homeCode} className="mt-0.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-sm text-slate-500" />
                        </label>
                        <label className="text-xs text-slate-500">
                          Public display name
                          <input
                            defaultValue={home.publicDisplayName ?? ""}
                            onBlur={(e) => {
                              if (e.target.value !== (home.publicDisplayName ?? ""))
                                updateHome(home.id, { publicDisplayName: e.target.value });
                            }}
                            className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
                          />
                        </label>
                        <label className="text-xs text-slate-500">
                          Configuration
                          <input
                            defaultValue={home.configuration}
                            onBlur={(e) => {
                              if (e.target.value !== home.configuration) updateHome(home.id, { configuration: e.target.value });
                            }}
                            className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
                          />
                        </label>
                        <label className="text-xs text-slate-500">
                          Carpet area (sq. ft.)
                          <input
                            type="number"
                            min={1}
                            defaultValue={home.carpetAreaSqFt ?? ""}
                            onBlur={(e) => {
                              if (e.target.value !== String(home.carpetAreaSqFt ?? ""))
                                updateHome(home.id, { carpetAreaSqFt: e.target.value === "" ? null : Number(e.target.value) });
                            }}
                            className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
                          />
                        </label>
                        <label className="text-xs text-slate-500">
                          Orientation
                          <input
                            defaultValue={home.orientation ?? ""}
                            onBlur={(e) => {
                              if (e.target.value !== (home.orientation ?? "")) updateHome(home.id, { orientation: e.target.value });
                            }}
                            className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
                          />
                        </label>
                        <label className="text-xs text-slate-500">
                          Availability
                          <select
                            value={home.availability}
                            onChange={(e) => updateHome(home.id, { availability: e.target.value })}
                            className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm"
                          >
                            {AVAILABILITIES.map((a) => (
                              <option key={a}>{a}</option>
                            ))}
                          </select>
                        </label>
                        <label className="text-xs text-slate-500">
                          GLB mesh IDs (for future 3D models)
                          <input
                            defaultValue={home.meshIds.join(", ")}
                            onBlur={(e) => {
                              if (e.target.value !== home.meshIds.join(", "))
                                updateHome(home.id, {
                                  meshIds: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                                });
                            }}
                            className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm font-mono"
                          />
                        </label>
                        <label className="text-xs text-amber-700">
                          Internal resident reference (never published)
                          <input
                            defaultValue={home.internalResidentReference ?? ""}
                            onBlur={(e) => {
                              if (e.target.value !== (home.internalResidentReference ?? ""))
                                updateHome(home.id, { internalResidentReference: e.target.value });
                            }}
                            className="mt-0.5 w-full rounded-lg border border-amber-200 bg-amber-50 px-2 py-1.5 text-sm"
                          />
                        </label>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                        <label className="flex items-center gap-1.5 text-slate-700">
                          <input
                            type="checkbox"
                            checked={home.showPublicName}
                            onChange={(e) => updateHome(home.id, { showPublicName: e.target.checked })}
                          />
                          Show public display name
                        </label>
                        <label className="text-xs text-slate-500">
                          Floor plan (JPG, PNG, WebP or SVG, max 8 MB):{" "}
                          <input
                            type="file"
                            accept=".webp,.png,.jpg,.jpeg,.svg"
                            onChange={onFile("floor-plan", home.id)}
                            className="text-xs"
                          />
                        </label>
                        <label className="text-xs text-slate-500">
                          Add interior image (JPG, PNG or WebP, max 8 MB):{" "}
                          <input
                            type="file"
                            accept=".webp,.png,.jpg,.jpeg"
                            onChange={onFile("interior", home.id)}
                            className="text-xs"
                          />
                        </label>
                        {home === floor.homes.at(-1) && (
                          <button
                            onClick={() => {
                              if (confirm(`Remove home ${home.homeCode} from the draft?`)) {
                                patch({ op: "remove-home", homeId: home.id });
                              }
                            }}
                            className="ml-auto text-xs font-semibold text-red-700 underline"
                          >
                            Remove home
                          </button>
                        )}
                      </div>
                      {(home.floorPlanFile || !!home.interiorFiles?.length) && (
                        <div className="mt-3 flex flex-wrap gap-3">
                          {home.floorPlanFile && (
                            <UploadedImage
                              file={home.floorPlanFile}
                              label="Floor plan"
                              onRemove={() => updateHome(home.id, { floorPlanFile: null })}
                            />
                          )}
                          {home.interiorFiles?.map((file, i) => (
                            <UploadedImage
                              key={file}
                              file={file}
                              label={`Interior ${i + 1}`}
                              onRemove={() =>
                                updateHome(home.id, { interiorFiles: home.interiorFiles!.filter((f) => f !== file) })
                              }
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                  {floor.homes.length === 0 && <p className="text-sm text-slate-400">No homes on this floor yet.</p>}
                </div>
              </section>
            ))}

        <section className="mt-6 rounded-2xl bg-white p-4 shadow">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">Monitoring</h2>
            <button
              onClick={async () => {
                const res = await fetch("/api/admin/logs");
                if (res.ok) setLogs(await res.json());
              }}
              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Refresh
            </button>
          </div>
          {logs && (
            <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <h3 className="text-sm font-medium text-slate-700">Recent interactions ({logs.analytics.length})</h3>
                <pre className="mt-1 max-h-64 overflow-auto rounded-lg bg-slate-50 p-2 text-[11px] text-slate-600">
                  {JSON.stringify(logs.analytics.slice(-30), null, 1)}
                </pre>
              </div>
              <div>
                <h3 className="text-sm font-medium text-slate-700">Recent errors ({logs.errors.length})</h3>
                <pre className="mt-1 max-h-64 overflow-auto rounded-lg bg-slate-50 p-2 text-[11px] text-slate-600">
                  {JSON.stringify(logs.errors.slice(-20), null, 1)}
                </pre>
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function UploadedImage({ file, label, onRemove }: { file: string; label: string; onRemove: () => void }) {
  return (
    <figure className="w-24 text-xs text-slate-600">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/api/files/${file}`} alt={label} className="h-16 w-24 rounded-lg border border-slate-200 object-cover" />
      <figcaption className="mt-1 flex justify-between">
        {label}
        <button onClick={onRemove} className="font-semibold text-red-700 underline" aria-label={`Remove ${label}`}>
          Remove
        </button>
      </figcaption>
    </figure>
  );
}

function Leads({ logs }: { logs: Logs }) {
  const leads = [
    ...logs.reservations.map((l) => ({ ...l, kind: "Reservation" })),
    ...logs.enquiries.map((l) => ({ ...l, kind: "Enquiry" })),
  ].sort((a, b) => b.ts.localeCompare(a.ts));
  return (
    <section className="mb-6 rounded-2xl bg-white p-4 shadow">
      <h2 className="font-semibold text-slate-900">Leads ({leads.length})</h2>
      <p className="mt-1 text-xs text-slate-500">
        Reservation requests and enquiries, newest first. After taking a reservation payment, set the home to
        “reserved” below and publish.
      </p>
      {leads.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">No requests yet.</p>
      ) : (
        <div className="mt-3 max-h-96 overflow-auto">
          <table className="w-full min-w-[640px] text-left text-sm text-slate-700">
            <thead className="text-xs text-slate-500">
              <tr>
                {["Received", "Type", "Home", "Name", "Phone", "Email", "Reference"].map((h) => (
                  <th key={h} className="py-1.5 pr-4 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {leads.map((l) => (
                <tr key={l.reference} className="border-t border-slate-100">
                  <td className="whitespace-nowrap py-2 pr-4">
                    {new Date(l.ts).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                  </td>
                  <td className="py-2 pr-4">{l.kind}</td>
                  <td className="py-2 pr-4">{l.homeCode}{l.project ? ` · ${l.project}` : ""}</td>
                  <td className="py-2 pr-4">{l.name ?? "Not given"}</td>
                  <td className="whitespace-nowrap py-2 pr-4">
                    {l.phone ? <a className="underline" href={`tel:${l.phone}`}>{l.phone}</a> : "Not given"}
                  </td>
                  <td className="py-2 pr-4">
                    {l.email ? <a className="underline" href={`mailto:${l.email}`}>{l.email}</a> : ""}
                  </td>
                  <td className="py-2 font-mono text-xs">{l.reference}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
