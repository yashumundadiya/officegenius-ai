import { after, NextResponse } from "next/server";
import { z } from "zod";
import { setSessionCookie, verifyPassword } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { extractRequestMeta, notifyDeveloperAuthEvent } from "@/lib/notifications";
import { checkRateLimit, getClientIp } from "@/lib/security";

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: Request) {
  const rl = checkRateLimit(`auth-login:${getClientIp(req)}`, 12, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many login attempts. Please wait a minute." }, { status: 429 });
  }

  try {
    const body = await req.json();
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Please enter both email and password." }, { status: 400 });
    }

    const email = parsed.data.email.trim().toLowerCase();
    const db = getDb();
    const row = db
      .prepare("SELECT * FROM users WHERE email = ?")
      .get(email) as Record<string, unknown> | undefined;

    if (!row || !verifyPassword(parsed.data.password, String(row.password_hash))) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const userId = String(row.user_id);
    const meta = extractRequestMeta(req);
    const safeUser = {
      user_id: userId,
      name: String(row.name),
      email: String(row.email),
      role: row.role === "admin" ? "admin" : "user",
      preferred_language: row.preferred_language === "hi" ? "hi" : "en",
      created_at: String(row.created_at),
    };

    after(async () => {
      await notifyDeveloperAuthEvent({
        event: "login",
        userId: safeUser.user_id,
        name: safeUser.name,
        email: safeUser.email,
        role: safeUser.role,
        ...meta,
      });
    });

    const res = NextResponse.json({ user: safeUser });
    return setSessionCookie(res, userId);
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Login failed." }, { status: 500 });
  }
}
