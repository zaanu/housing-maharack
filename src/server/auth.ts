import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "mh_admin";
const SESSION_SECONDS = 60 * 60 * 8;

function adminPassword(): string | null {
  return process.env.ADMIN_PASSWORD || null;
}

/** `<expiry ms>.<hmac of expiry>`, so a copied cookie stops working too. */
function sessionToken(pw: string, expires: number): string {
  const mac = crypto.createHmac("sha256", pw).update(`maharack-admin-session-v2.${expires}`).digest("hex");
  return `${expires}.${mac}`;
}

export function verifyPassword(password: string): boolean {
  const pw = adminPassword();
  if (!pw) return false;
  const a = Buffer.from(password);
  const b = Buffer.from(pw);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function setAdminCookie(): Promise<void> {
  const pw = adminPassword();
  if (!pw) return;
  (await cookies()).set(COOKIE, sessionToken(pw, Date.now() + SESSION_SECONDS * 1000), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_SECONDS,
  });
}

export async function clearAdminCookie(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

export async function isAdmin(): Promise<boolean> {
  const pw = adminPassword();
  if (!pw) return false;
  const value = (await cookies()).get(COOKIE)?.value;
  if (!value) return false;
  const expires = Number(value.split(".")[0]);
  if (!(expires > Date.now())) return false;
  const expected = sessionToken(pw, expires);
  const a = Buffer.from(value);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
