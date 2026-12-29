import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { hashResetToken } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/security";

const ForgotSchema = z.object({
  email: z.string().email(),
});

export async function POST(req: Request) {
  const rl = checkRateLimit(`auth-forgot:${getClientIp(req)}`, 8, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests. Please wait." }, { status: 429 });
  }

  try {
    const body = await req.json();
    const parsed = ForgotSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }

    const email = parsed.data.email.trim().toLowerCase();
    const db = getDb();
    const user = db.prepare("SELECT user_id FROM users WHERE email = ?").get(email) as { user_id: string } | undefined;

    if (user) {
      const rawToken = crypto.randomBytes(24).toString("hex");
      const tokenHash = hashResetToken(rawToken);
      const expiresAt = new Date(Date.now() + 1000 * 60 * 30).toISOString(); // 30 mins
      db.prepare(
        "INSERT INTO password_reset_tokens (token_hash, user_id, expires_at, used_at) VALUES (?, ?, ?, NULL)"
      ).run(tokenHash, user.user_id, expiresAt);

      // In production, deliver this link via SMTP/Resend/Supabase Auth instead of returning it.
      const isDev = process.env.NODE_ENV !== "production";
      return NextResponse.json({
        message: "If an account exists for that email, a password reset link has been generated (valid for 30 minutes).",
        ...(isDev ? { devResetToken: rawToken } : {}),
      });
    }

    return NextResponse.json({
      message: "If an account exists for that email, a password reset link has been generated (valid for 30 minutes).",
    });
  } catch (err) {
    console.error("Forgot password error:", err);
    return NextResponse.json({ error: "Request failed." }, { status: 500 });
  }
}
