// Contact details collected by the reserve and enquiry forms. Shared by the
// client form and the API routes so both apply the same rules.

export type Contact = { name: string; phone: string; email?: string };

export function parseContact(input: unknown): { contact: Contact } | { error: string } {
  const raw = (input ?? {}) as Record<string, unknown>;
  const text = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");
  const name = text(raw.name);
  const phone = text(raw.phone);
  const email = text(raw.email);

  if (name.length < 2 || name.length > 80) return { error: "Please enter your name" };
  const digits = phone.replace(/\D/g, "");
  if (!/^\+?[\d\s().-]+$/.test(phone) || digits.length < 8 || digits.length > 15) {
    return { error: "Please enter a valid phone number" };
  }
  if (email && (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    return { error: "Please enter a valid email address" };
  }
  return { contact: { name, phone, email: email || undefined } };
}
