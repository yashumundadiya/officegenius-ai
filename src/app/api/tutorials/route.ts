import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, mapTutorialRow } from "@/lib/db";
import { slugify } from "@/lib/security";

const CreateTutorialSchema = z.object({
  title: z.string().min(3).max(160),
  application_type: z.enum(["excel", "word", "powerpoint"]),
  category: z.string().min(2).max(80),
  summary: z.string().min(5).max(800),
  steps: z.array(
    z.object({
      title: z.string().min(1).max(120),
      detail: z.string().min(1).max(800),
      tip: z.string().max(400).optional(),
    })
  ).min(1).max(20),
  example: z.string().max(500).optional().nullable(),
  sample_data: z.string().max(1500).optional().nullable(),
  estimated_minutes: z.number().int().min(1).max(180).default(10),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]).default("beginner"),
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
    const rows = db
      .prepare(`SELECT * FROM tutorials ${where} ORDER BY difficulty ASC, created_at DESC`)
      .all(...values) as Record<string, unknown>[];

    return NextResponse.json({ items: rows.map(mapTutorialRow) });
  } catch (err) {
    console.error("GET /api/tutorials error:", err);
    return NextResponse.json({ error: "Failed to load tutorials" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = CreateTutorialSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }
    const d = parsed.data;
    const db = getDb();
    const id = crypto.randomUUID();
    let slug = `${d.application_type}-tut-${slugify(d.title)}`;
    if (db.prepare("SELECT 1 FROM tutorials WHERE slug = ?").get(slug)) {
      slug = `${slug}-${id.slice(0, 6)}`;
    }
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO tutorials (
        tutorial_id, slug, title, application_type, category, summary, steps, example,
        sample_data, estimated_minutes, difficulty, is_recent, source_url, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, NULL, ?, ?)
    `).run(
      id,
      slug,
      d.title,
      d.application_type,
      d.category,
      d.summary,
      JSON.stringify(d.steps),
      d.example ?? null,
      d.sample_data ?? null,
      d.estimated_minutes,
      d.difficulty,
      now,
      now
    );

    const row = db.prepare("SELECT * FROM tutorials WHERE tutorial_id = ?").get(id) as Record<string, unknown>;
    return NextResponse.json({ item: mapTutorialRow(row) }, { status: 201 });
  } catch (err) {
    console.error("POST /api/tutorials error:", err);
    return NextResponse.json({ error: "Failed to create tutorial" }, { status: 500 });
  }
}
