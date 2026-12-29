import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { slugify } from "@/lib/security";

const DecisionSchema = z.object({
  status: z.enum(["approved", "rejected"]),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = DecisionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid status decision" }, { status: 400 });
    }

    const db = getDb();
    const row = db
      .prepare("SELECT * FROM pending_updates WHERE update_id = ?")
      .get(id) as Record<string, unknown> | undefined;

    if (!row) {
      return NextResponse.json({ error: "Pending update not found" }, { status: 404 });
    }

    const now = new Date().toISOString();
    db.prepare("UPDATE pending_updates SET status = ?, verified_at = ? WHERE update_id = ?").run(
      parsed.data.status,
      now,
      id
    );

    // If approved, publish safely into office_content avoiding duplicates
    let publishedContentId: string | null = null;
    if (parsed.data.status === "approved") {
      const appType = String(row.application_type);
      const title = String(row.title);
      const existing = db
        .prepare("SELECT content_id FROM office_content WHERE application_type = ? AND LOWER(title) = LOWER(?)")
        .get(appType, title) as { content_id: string } | undefined;

      if (existing) {
        publishedContentId = existing.content_id;
        db.prepare(`
          UPDATE office_content
          SET description = ?, syntax = ?, example = ?, explanation = ?,
              supported_versions = ?, source_url = ?, is_recent = 1, last_verified_at = ?, updated_at = ?
          WHERE content_id = ?
        `).run(
          String(row.description),
          row.syntax ? String(row.syntax) : null,
          row.example ? String(row.example) : null,
          row.explanation ? String(row.explanation) : String(row.description),
          String(row.supported_versions),
          String(row.source_url),
          now,
          now,
          existing.content_id
        );
      } else {
        publishedContentId = crypto.randomUUID();
        let slug = `${appType}-${slugify(title)}`;
        if (db.prepare("SELECT 1 FROM office_content WHERE slug = ?").get(slug)) {
          slug = `${slug}-${publishedContentId.slice(0, 6)}`;
        }
        db.prepare(`
          INSERT INTO office_content (
            content_id, slug, application_type, category, title, description, syntax, example,
            example_result, explanation, what_is_it, why_used, where_to_find, how_to_use,
            steps, common_mistakes, shortcuts, related_items, keywords, difficulty,
            supported_versions, is_popular, is_recent, source_url, last_verified_at, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, NULL, NULL, '[]', '[]', '[]', '[]', ?, ?, ?, 0, 1, ?, ?, ?, ?)
        `).run(
          publishedContentId,
          slug,
          appType,
          String(row.category),
          title,
          String(row.description),
          row.syntax ? String(row.syntax) : null,
          row.example ? String(row.example) : null,
          row.explanation ? String(row.explanation) : String(row.description),
          String(row.description),
          row.explanation ? String(row.explanation) : String(row.description),
          JSON.stringify([title.toLowerCase(), "new feature", "microsoft 365"]),
          String(row.difficulty),
          String(row.supported_versions),
          String(row.source_url),
          now,
          now,
          now
        );
      }
    }

    return NextResponse.json({
      update_id: id,
      status: parsed.data.status,
      publishedContentId,
    });
  } catch (err) {
    console.error("PATCH /api/updates/[id] error:", err);
    return NextResponse.json({ error: "Failed to process update decision" }, { status: 500 });
  }
}
