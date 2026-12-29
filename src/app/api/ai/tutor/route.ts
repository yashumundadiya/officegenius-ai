import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { askOfficeTutor } from "@/lib/ai";
import { attachGuestCookie, getOwnerContext } from "@/lib/auth";
import { getDb, mapQuestionRow } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/security";

const TutorRequestSchema = z.object({
  message: z.string().min(2).max(2000),
  language: z.enum(["en", "hi"]).default("en"),
  appContext: z.enum(["excel", "word", "powerpoint", "general"]).default("general"),
  previousInteractionId: z.string().max(200).optional().nullable(),
});

export async function GET() {
  try {
    const ctx = await getOwnerContext();
    const db = getDb();
    const rows = db
      .prepare(
        "SELECT * FROM user_questions WHERE owner_id = ? AND mode = 'tutor' ORDER BY created_at DESC LIMIT 30"
      )
      .all(ctx.ownerId) as Record<string, unknown>[];

    const res = NextResponse.json({ history: rows.map(mapQuestionRow) });
    return attachGuestCookie(res, ctx.newGuestId);
  } catch (err) {
    console.error("GET /api/ai/tutor error:", err);
    return NextResponse.json({ error: "Failed to load tutor history" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const rl = checkRateLimit(`ai-tutor:${getClientIp(req)}`, 25, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit exceeded. Try again in ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const parsed = TutorRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid question (2–2000 characters)." },
        { status: 400 }
      );
    }

    const { message, language, appContext, previousInteractionId } = parsed.data;
    const ctx = await getOwnerContext();

    const aiResult = await askOfficeTutor({
      message,
      language,
      appContext,
      previousInteractionId,
    });

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const db = getDb();
    db.prepare(`
      INSERT INTO user_questions (
        question_id, owner_id, user_id, mode, application_type, question,
        image_url, ai_response, structured_response, interaction_id, language, is_saved, created_at
      ) VALUES (?, ?, ?, 'tutor', ?, ?, NULL, ?, NULL, ?, ?, 0, ?)
    `).run(
      id,
      ctx.ownerId,
      ctx.user?.user_id ?? null,
      appContext,
      message,
      aiResult.reply,
      aiResult.interactionId,
      language,
      now
    );

    const saved = db.prepare("SELECT * FROM user_questions WHERE question_id = ?").get(id) as Record<string, unknown>;
    const res = NextResponse.json({
      item: mapQuestionRow(saved),
      aiConfigured: aiResult.aiConfigured,
      relatedContentSlugs: aiResult.relatedContentSlugs,
    });
    return attachGuestCookie(res, ctx.newGuestId);
  } catch (err) {
    console.error("POST /api/ai/tutor error:", err);
    return NextResponse.json(
      { error: "AI Tutor encountered an error processing your question. Please verify your API configuration and try again." },
      { status: 500 }
    );
  }
}
