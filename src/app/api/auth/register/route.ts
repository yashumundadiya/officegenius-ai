import crypto from "node:crypto";
import { after, NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword, setSessionCookie } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { extractRequestMeta, notifyDeveloperAuthEvent } from "@/lib/notifications";
import { checkRateLimit, getClientIp } from "@/lib/security";

const RegisterSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email().max(160),
  password: z.string().min(8).max(128),
  preferred_language: z.enum(["en", "hi"]).optional(),
});

export async function POST(req: Request) {
  const rl = checkRateLimit(`auth-reg:${getClientIp(req)}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many attempts. Please wait a minute." }, { status: 429 });
  }

  try {
    const body = await req.json();
    const parsed = RegisterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid name, email, and password (at least 8 characters)." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const db = getDb();
    const existing = db.prepare("SELECT user_id FROM users WHERE email = ?").get(email);
    if (existing) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }

    const userId = crypto.randomUUID();
    const now = new Date().toISOString();
    const passwordHash = hashPassword(parsed.data.password);

    db.prepare(`
      INSERT INTO users (user_id, name, email, password_hash, role, preferred_language, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'user', ?, ?, ?)
    `).run(userId, parsed.data.name.trim(), email, passwordHash, parsed.data.preferred_language ?? "en", now, now);

    const safeUser = {
      user_id: userId,
      name: parsed.data.name.trim(),
      email,
      role: "user",
      preferred_language: parsed.data.preferred_language ?? "en",
      created_at: now,
    };
    const meta = extractRequestMeta(req);

    after(async () => {
      await notifyDeveloperAuthEvent({
        event: "register",
        userId: safeUser.user_id,
        name: safeUser.name,
        email: safeUser.email,
        role: safeUser.role,
        ...meta,
      });
    });

    const res = NextResponse.json({ user: safeUser }, { status: 201 });
    return setSessionCookie(res, userId);
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json({ error: "Registration failed." }, { status: 500 });
  }
}
