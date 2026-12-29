import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { attachGuestCookie, getOwnerContext } from "@/lib/auth";
import { getDb, mapQuizRow } from "@/lib/db";
import { gradeFormulaAnswer } from "@/lib/security";

const SubmitSchema = z.object({
  quizId: z.string().min(1),
  answer: z.string().min(1).max(400),
});

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const app = searchParams.get("app");
    const difficulty = searchParams.get("difficulty");

    const clauses: string[] = [];
    const values: string[] = [];
    if (app && ["excel", "word", "powerpoint"].includes(app)) {
      clauses.push("application_type = ?");
      values.push(app);
    }
    if (difficulty && ["beginner", "intermediate", "advanced"].includes(difficulty)) {
      clauses.push("difficulty = ?");
      values.push(difficulty);
    }
    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";

    const db = getDb();
    const allRows = db.prepare("SELECT * FROM quiz_questions ORDER BY created_at ASC").all() as Record<string, unknown>[];
    const filteredRows = db
      .prepare(`SELECT * FROM quiz_questions ${where} ORDER BY difficulty ASC, application_type ASC`)
      .all(...values) as Record<string, unknown>[];

    // Deterministic Daily Challenge based on YYYY-MM-DD
    const dayKey = new Date().toISOString().slice(0, 10);
    let hash = 0;
    for (let i = 0; i < dayKey.length; i++) hash = (hash * 31 + dayKey.charCodeAt(i)) >>> 0;
    const dailyQuestion = allRows.length > 0 ? mapQuizRow(allRows[hash % allRows.length]) : null;

    const ctx = await getOwnerContext();
    const statsRow = db
      .prepare(
        "SELECT COUNT(*) as total, COALESCE(SUM(is_correct), 0) as correct FROM quiz_attempts WHERE owner_id = ?"
      )
      .get(ctx.ownerId) as { total: number; correct: number };

    const byApp = db
      .prepare(`
        SELECT q.application_type, COUNT(*) as attempts, COALESCE(SUM(a.is_correct), 0) as correct
        FROM quiz_attempts a
        JOIN quiz_questions q ON a.quiz_id = q.quiz_id
        WHERE a.owner_id = ?
        GROUP BY q.application_type
      `)
      .all(ctx.ownerId) as { application_type: string; attempts: number; correct: number }[];

    const res = NextResponse.json({
      questions: filteredRows.map(mapQuizRow),
      dailyChallenge: dailyQuestion,
      dailyDate: dayKey,
      progress: {
        totalAttempts: statsRow.total,
        correctAttempts: statsRow.correct,
        accuracy: statsRow.total > 0 ? Math.round((statsRow.correct / statsRow.total) * 100) : 0,
        byApp,
      },
    });
    return attachGuestCookie(res, ctx.newGuestId);
  } catch (err) {
    console.error("GET /api/practice error:", err);
    return NextResponse.json({ error: "Failed to load practice quizzes" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = SubmitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Please provide a valid answer." }, { status: 400 });
    }

    const db = getDb();
    const row = db
      .prepare("SELECT * FROM quiz_questions WHERE quiz_id = ?")
      .get(parsed.data.quizId) as Record<string, unknown> | undefined;
    if (!row) {
      return NextResponse.json({ error: "Question not found" }, { status: 404 });
    }

    const q = mapQuizRow(row);
    const isCorrect =
      q.question_type === "formula"
        ? gradeFormulaAnswer(parsed.data.answer, q.correct_answer, q.accepted_answers)
        : parsed.data.answer.trim().toLowerCase() === q.correct_answer.trim().toLowerCase();

    const ctx = await getOwnerContext();
    db.prepare(
      "INSERT INTO quiz_attempts (attempt_id, owner_id, quiz_id, submitted_answer, is_correct, attempted_at) VALUES (?, ?, ?, ?, ?, ?)"
    ).run(
      crypto.randomUUID(),
      ctx.ownerId,
      q.quiz_id,
      parsed.data.answer.trim(),
      isCorrect ? 1 : 0,
      new Date().toISOString()
    );

    const statsRow = db
      .prepare(
        "SELECT COUNT(*) as total, COALESCE(SUM(is_correct), 0) as correct FROM quiz_attempts WHERE owner_id = ?"
      )
      .get(ctx.ownerId) as { total: number; correct: number };

    const res = NextResponse.json({
      isCorrect,
      correctAnswer: q.correct_answer,
      explanation: q.explanation,
      progress: {
        totalAttempts: statsRow.total,
        correctAttempts: statsRow.correct,
        accuracy: statsRow.total > 0 ? Math.round((statsRow.correct / statsRow.total) * 100) : 0,
      },
    });
    return attachGuestCookie(res, ctx.newGuestId);
  } catch (err) {
    console.error("POST /api/practice error:", err);
    return NextResponse.json({ error: "Failed to grade answer" }, { status: 500 });
  }
}
