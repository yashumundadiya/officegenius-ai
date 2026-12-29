import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import type { SafeUser } from "@/lib/types";

const SESSION_COOKIE = "og_session";
const GUEST_COOKIE = "og_guest_id";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 14; // 14 days

function getSigningSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    return process.env.SESSION_SECRET;
  }
  // Stable per-process fallback for local dev only — configure SESSION_SECRET in production
  const g = globalThis as unknown as { __ogDevSecret?: string };
  if (!g.__ogDevSecret) {
    g.__ogDevSecret = crypto.createHash("sha256").update(`officegenius-local-${process.cwd()}`).digest("hex");
  }
  return g.__ogDevSecret;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, expectedHex] = stored.split(":");
  if (!salt || !expectedHex) return false;
  const actual = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function signPayload(payloadB64: string): string {
  return crypto.createHmac("sha256", getSigningSecret()).update(payloadB64).digest("base64url");
}

export function createSessionToken(userId: string): string {
  const payload = {
    uid: userId,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${payloadB64}.${signPayload(payloadB64)}`;
}

export function verifySessionToken(token: string | undefined): string | null {
  if (!token) return null;
  const [payloadB64, sig] = token.split(".");
  if (!payloadB64 || !sig) return null;
  const expectedSig = signPayload(payloadB64);
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as {
      uid: string;
      exp: number;
    };
    if (!payload.uid || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload.uid;
  } catch {
    return null;
  }
}

export async function getCurrentUser(): Promise<SafeUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  const userId = verifySessionToken(token);
  if (!userId) return null;

  const db = getDb();
  const row = db
    .prepare("SELECT user_id, name, email, role, preferred_language, created_at FROM users WHERE user_id = ?")
    .get(userId) as Record<string, unknown> | undefined;
  if (!row) return null;

  return {
    user_id: String(row.user_id),
    name: String(row.name),
    email: String(row.email),
    role: row.role === "admin" ? "admin" : "user",
    preferred_language: row.preferred_language === "hi" ? "hi" : "en",
    created_at: String(row.created_at),
  };
}

/**
 * Returns the active owner scope for bookmarks, history, collections, and AI questions.
 * Signed-in users use `user:<user_id>`. Guests get a persistent HTTP-only `guest:<uuid>` cookie.
 */
export async function getOwnerContext(): Promise<{
  ownerId: string;
  user: SafeUser | null;
  newGuestId: string | null;
}> {
  const user = await getCurrentUser();
  if (user) {
    return { ownerId: `user:${user.user_id}`, user, newGuestId: null };
  }
  const store = await cookies();
  const existingGuest = store.get(GUEST_COOKIE)?.value;
  if (existingGuest && /^[a-f0-9-]{36}$/i.test(existingGuest)) {
    return { ownerId: `guest:${existingGuest}`, user: null, newGuestId: null };
  }
  const fresh = crypto.randomUUID();
  return { ownerId: `guest:${fresh}`, user: null, newGuestId: fresh };
}

export function attachGuestCookie(res: NextResponse, newGuestId: string | null): NextResponse {
  if (newGuestId) {
    res.cookies.set(GUEST_COOKIE, newGuestId, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }
  return res;
}

export function setSessionCookie(res: NextResponse, userId: string): NextResponse {
  const token = createSessionToken(userId);
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
  return res;
}

export function clearSessionCookie(res: NextResponse): NextResponse {
  res.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}

export function hashResetToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}
