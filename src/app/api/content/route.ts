import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, mapContentRow } from "@/lib/db";
import { checkRateLimit, getClientIp, slugify } from "@/lib/security";

const CreateContentSchema = z.object({
  application_type: z.enum(["excel", "word", "powerpoint"]),
  category: z.string().min(2).max(80),
  title: z.string().min(1).max(120),
  description: z.string().min(5).max(1000),
  syntax: z.string().max(400).optional().nullable(),
  example: z.string().max(600).optional().nullable(),
  example_result: z.string().max(600).optional().nullable(),
  explanation: z.string().min(5).max(2000),
  what_is_it: z.string().max(1000).optional().nullable(),
  why_used: z.string().max(1000).optional().nullable(),
  where_to_find: z.string().max(500).optional().nullable(),
  how_to_use: z.string().max(1000).optional().nullable(),
  steps: z.array(z.string().max(500)).max(20).optional(),
  common_mistakes: z.array(z.string().max(500)).max(15).optional(),
  shortcuts: z.array(z.string().max(200)).max(15).optional(),
  related_items: z.array(z.string().max(120)).max(15).optional(),
  keywords: z.array(z.string().max(80)).max(25).optional(),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]).default("beginner"),
  supported_versions: z.string().max(300).default("Microsoft 365, Office 2021, Office 2019"),
  is_popular: z.boolean().optional(),
  is_recent: z.boolean().optional(),
  source_url: z.string().url().optional().nullable().or(z.literal("")),
});

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const app = searchParams.get("app");
    const category = searchParams.get("category");
    const difficulty = searchParams.get("difficulty");
    const recent = searchParams.get("recent");
    const popular = searchParams.get("popular");
    const q = searchParams.get("q")?.trim().toLowerCase();

    const clauses: string[] = [];
    const values: (string | number)[] = [];

    if (app && ["excel", "word", "powerpoint"].includes(app)) {
      clauses.push("application_type = ?");
      values.push(app);
    }
    if (category && category !== "all") {
      clauses.push("category = ?");
      values.push(category);
    }
    if (difficulty && ["beginner", "intermediate", "advanced"].includes(difficulty)) {
      clauses.push("difficulty = ?");
      values.push(difficulty);
    }
    if (recent === "1") clauses.push("is_recent = 1");
    if (popular === "1") clauses.push("is_popular = 1");
    if (q) {
      clauses.push("(LOWER(title) LIKE ? OR LOWER(description) LIKE ? OR LOWER(keywords) LIKE ? OR LOWER(category) LIKE ?)");
      const like = `%${q}%`;
      values.push(like, like, like, like);
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const db = getDb();
    const rows = db
      .prepare(`SELECT * FROM office_content ${where} ORDER BY is_popular DESC, title ASC`)
      .all(...values) as Record<string, unknown>[];

    const catRows = (app && ["excel", "word", "powerpoint"].includes(app)
      ? db.prepare("SELECT DISTINCT category FROM office_content WHERE application_type = ? ORDER BY category ASC").all(app)
      : db.prepare("SELECT DISTINCT category FROM office_content ORDER BY category ASC").all()) as { category: string }[];

    return NextResponse.json({
      items: rows.map(mapContentRow),
      categories: catRows.map((c) => c.category),
      total: rows.length,
    });
  } catch (err) {
    console.error("GET /api/content error:", err);
    return NextResponse.json({ error: "Failed to load content" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const rl = checkRateLimit(`content-write:${getClientIp(req)}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  try {
    const body = await req.json();
    const parsed = CreateContentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const db = getDb();
    const id = crypto.randomUUID();
    const baseSlug = `${data.application_type}-${slugify(data.title)}`;
    let slug = baseSlug;
    const exists = db.prepare("SELECT 1 FROM office_content WHERE slug = ?").get(slug);
    if (exists) slug = `${baseSlug}-${id.slice(0, 6)}`;

    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO office_content (
        content_id, slug, application_type, category, title, description, syntax, example,
        example_result, explanation, what_is_it, why_used, where_to_find, how_to_use,
        steps, common_mistakes, shortcuts, related_items, keywords, difficulty,
        supported_versions, is_popular, is_recent, source_url, last_verified_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      slug,
      data.application_type,
      data.category,
      data.title,
      data.description,
      data.syntax ?? null,
      data.example ?? null,
      data.example_result ?? null,
      data.explanation,
      data.what_is_it ?? data.description,
      data.why_used ?? data.explanation,
      data.where_to_find ?? null,
      data.how_to_use ?? null,
      JSON.stringify(data.steps ?? []),
      JSON.stringify(data.common_mistakes ?? []),
      JSON.stringify(data.shortcuts ?? []),
      JSON.stringify(data.related_items ?? []),
      JSON.stringify(data.keywords ?? []),
      data.difficulty,
      data.supported_versions,
      data.is_popular ? 1 : 0,
      data.is_recent ? 1 : 1,
      data.source_url ? data.source_url : null,
      now,
      now,
      now
    );

    const created = db.prepare("SELECT * FROM office_content WHERE content_id = ?").get(id) as Record<string, unknown>;
    return NextResponse.json({ item: mapContentRow(created) }, { status: 201 });
  } catch (err) {
    console.error("POST /api/content error:", err);
    return NextResponse.json({ error: "Failed to create content entry" }, { status: 500 });
  }
}
