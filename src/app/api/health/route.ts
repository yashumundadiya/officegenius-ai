import { NextResponse } from "next/server";
import { isAiConfigured } from "@/lib/ai";
import { getDb } from "@/lib/db";
import { isEmailNotificationConfigured } from "@/lib/notifications";

export async function GET() {
  try {
    const db = getDb();
    const contentCounts = db
      .prepare("SELECT application_type, COUNT(*) as cnt FROM office_content GROUP BY application_type")
      .all() as { application_type: string; cnt: number }[];
    const tutorialCount = (db.prepare("SELECT COUNT(*) as cnt FROM tutorials").get() as { cnt: number }).cnt;
    const faqCount = (db.prepare("SELECT COUNT(*) as cnt FROM faqs").get() as { cnt: number }).cnt;
    const quizCount = (db.prepare("SELECT COUNT(*) as cnt FROM quiz_questions").get() as { cnt: number }).cnt;
    const pendingUpdatesCount = (
      db.prepare("SELECT COUNT(*) as cnt FROM pending_updates WHERE status = 'pending'").get() as { cnt: number }
    ).cnt;

    const counts: Record<string, number> = { excel: 0, word: 0, powerpoint: 0 };
    for (const row of contentCounts) counts[row.application_type] = row.cnt;

    return NextResponse.json({
      status: "ok",
      aiConfigured: isAiConfigured(),
      emailNotificationsConfigured: isEmailNotificationConfigured(),
      model: process.env.GEMINI_MODEL || "gemini-helium",
      counts: {
        excel: counts.excel,
        word: counts.word,
        powerpoint: counts.powerpoint,
        totalContent: counts.excel + counts.word + counts.powerpoint,
        tutorials: tutorialCount,
        faqs: faqCount,
        quizQuestions: quizCount,
        pendingUpdates: pendingUpdatesCount,
      },
    });
  } catch (err) {
    console.error("Health check error:", err);
    return NextResponse.json({ status: "error", message: "Database initialization failed" }, { status: 500 });
  }
}
