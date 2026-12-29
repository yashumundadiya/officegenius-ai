import { NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword, hashResetToken } from "@/lib/auth";
import { getDb } from "@/lib/db";

const ResetSchema = z.object({
  token: z.string().min(10),
  newPassword: z.string().min(8).max(128),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = ResetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Provide a valid reset token and a new password (min 8 characters)." },
        { status: 400 }
      );
    }

    const tokenHash = hashResetToken(parsed.data.token.trim());
    const db = getDb();
    const row = db
      .prepare("SELECT * FROM password_reset_tokens WHERE token_hash = ?")
      .get(tokenHash) as { token_hash: string; user_id: string; expires_at: string; used_at: string | null } | undefined;

    if (!row || row.used_at || new Date(row.expires_at).getTime() < Date.now()) {
      return NextResponse.json({ error: "Reset token is invalid or expired." }, { status: 400 });
    }

    const now = new Date().toISOString();
    const passwordHash = hashPassword(parsed.data.newPassword);
    db.prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE user_id = ?").run(
      passwordHash,
      now,
      row.user_id
    );
    db.prepare("UPDATE password_reset_tokens SET used_at = ? WHERE token_hash = ?").run(now, tokenHash);

    return NextResponse.json({ reset: true, message: "Password updated successfully. You can now sign in." });
  } catch (err) {
    console.error("Reset password error:", err);
    return NextResponse.json({ error: "Failed to reset password." }, { status: 500 });
  }
}
