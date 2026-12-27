"use client";

import { useState } from "react";
import { parseContact, type Contact } from "@/lib/contact";

const FIELDS = [
  { key: "name", label: "Full name", type: "text", autoComplete: "name", required: true },
  { key: "phone", label: "Phone", type: "tel", autoComplete: "tel", required: true },
  { key: "email", label: "Email (optional)", type: "email", autoComplete: "email", required: false },
] as const;

/** Name / phone / email form used by the reserve and enquiry modals. */
export default function ContactForm({
  submitLabel,
  onSubmit,
}: {
  submitLabel: string;
  /** Resolves to an error message, or null when the request was accepted. */
  onSubmit: (contact: Contact) => Promise<string | null>;
}) {
  const [values, setValues] = useState({ name: "", phone: "", email: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseContact(values);
    if ("error" in parsed) {
      setError(parsed.error);
      return;
    }
    setError(null);
    setBusy(true);
    const failure = await onSubmit(parsed.contact);
    // on success the parent swaps this form for its confirmation
    if (failure) {
      setError(failure);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="mt-4 space-y-3">
      {FIELDS.map((f) => (
        <label key={f.key} className="block text-xs font-medium text-slate-600">
          {f.label}
          <input
            type={f.type}
            autoComplete={f.autoComplete}
            required={f.required}
            value={values[f.key]}
            onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:border-slate-600 focus:ring-2 focus:ring-slate-300"
          />
        </label>
      ))}
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <button
        disabled={busy}
        className="w-full rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-600 disabled:opacity-60"
      >
        {busy ? "Sending…" : submitLabel}
      </button>
      <p className="text-xs text-slate-500">Used only to contact you about this request.</p>
    </form>
  );
}
