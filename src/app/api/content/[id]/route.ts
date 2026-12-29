import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { attachGuestCookie, getOwnerContext } from "@/lib/auth";
import { getDb, mapContentRow } from "@/lib/db";

const UpdateContentSchema = z.object({
  category: z.string().min(2).max(80).optional(),
  title: z.string().min(1).max(120).optional(),
  description: z.string().min(5).max(1000).optional(),
  syntax: z.string().max(400).optional().nullable(),
  example: z.string().max(600).optional().nullable(),
  example_result: z.string().max(600).optional().nullable(),
  explanation: z.string().min(5).max(2000).optional(),
  where_to_find: z.string().max(500).optional().nullable(),
  how_to_use: z.string().max(1000).optional().nullable(),
  steps: z.array(z.string().max(500)).max(20).optional(),
  common_mistakes: z.array(z.string().max(500)).max(15).optional(),
  shortcuts: z.array(z.string().max(200)).max(15).optional(),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]).optional(),
  supported_versions: z.string().max(300).optional(),
  is_popular: z.boolean().optional(),
  is_recent: z.boolean().optional(),
  source_url: z.string().url().optional().nullable().or(z.literal("")),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const db = getDb();
    const row = db
      .prepare("SELECT * FROM office_content WHERE content_id = ? OR slug = ?")
      .get(id, id) as Record<string, unknown> | undefined;

    if (!row) {
      return NextResponse.json({ error: "Content item not found" }, { status: 404 });
    }

    const item = mapContentRow(row);
    const ctx = await getOwnerContext();

    // Track recently viewed
    db.prepare(`
      INSERT INTO recently_viewed (view_id, owner_id, item_type, item_id, viewed_at)
      VALUES (?, ?, 'content', ?, ?)
      ON CONFLICT(owner_id, item_type, item_id) DO UPDATE SET viewed_at = excluded.viewed_at
    `).run(crypto.randomUUID(), ctx.ownerId, item.content_id, new Date().toISOString());

    // Fetch related items
    const relatedRows =
      item.related_items.length > 0
        ? (db
            .prepare(
              `SELECT * FROM office_content WHERE title IN (${item.related_items.map(() => "?").join(",")}) LIMIT 6`
            )
            .all(...item.related_items) as Record<string, unknown>[])
        : [];

    const bookmarked = Boolean(
      db
        .prepare("SELECT 1 FROM bookmarks WHERE owner_id = ? AND item_type = 'content' AND item_id = ?")
        .get(ctx.ownerId, item.content_id)
    );

    const res = NextResponse.json({
      item,
      related: relatedRows.map(mapContentRow),
      bookmarked,
    });
    return attachGuestCookie(res, ctx.newGuestId);
  } catch (err) {
    console.error("GET /api/content/[id] error:", err);
    return NextResponse.json({ error: "Failed to load item" }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = UpdateContentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const db = getDb();
    const existing = db
      .prepare("SELECT * FROM office_content WHERE content_id = ? OR slug = ?")
      .get(id, id) as Record<string, unknown> | undefined;
    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const d = parsed.data;
    const updates: string[] = [];
    const values: (string | number | null)[] = [];

    if (d.category !== undefined) { updates.push("category = ?"); values.push(d.category); }
    if (d.title !== undefined) { updates.push("title = ?"); values.push(d.title); }
    if (d.description !== undefined) { updates.push("description = ?"); values.push(d.description); }
    if (d.syntax !== undefined) { updates.push("syntax = ?"); values.push(d.syntax); }
    if (d.example !== undefined) { updates.push("example = ?"); values.push(d.example); }
    if (d.example_result !== undefined) { updates.push("example_result = ?"); values.push(d.example_result); }
    if (d.explanation !== undefined) { updates.push("explanation = ?"); values.push(d.explanation); }
    if (d.where_to_find !== undefined) { updates.push("where_to_find = ?"); values.push(d.where_to_find); }
    if (d.how_to_use !== undefined) { updates.push("how_to_use = ?"); values.push(d.how_to_use); }
    if (d.steps !== undefined) { updates.push("steps = ?"); values.push(JSON.stringify(d.steps)); }
    if (d.common_mistakes !== undefined) { updates.push("common_mistakes = ?"); values.push(JSON.stringify(d.common_mistakes)); }
    if (d.shortcuts !== undefined) { updates.push("shortcuts = ?"); values.push(JSON.stringify(d.shortcuts)); }
    if (d.difficulty !== undefined) { updates.push("difficulty = ?"); values.push(d.difficulty); }
    if (d.supported_versions !== undefined) { updates.push("supported_versions = ?"); values.push(d.supported_versions); }
    if (d.is_popular !== undefined) { updates.push("is_popular = ?"); values.push(d.is_popular ? 1 : 0); }
    if (d.is_recent !== undefined) { updates.push("is_recent = ?"); values.push(d.is_recent ? 1 : 0); }
    if (d.source_url !== undefined) { updates.push("source_url = ?"); values.push(d.source_url || null); }

    const now = new Date().toISOString();
    updates.push("updated_at = ?", "last_verified_at = ?");
    values.push(now, now, String(existing.content_id));

    db.prepare(`UPDATE office_content SET ${updates.join(", ")} WHERE content_id = ?`).run(...values);
    const updated = db
      .prepare("SELECT * FROM office_content WHERE content_id = ?")
      .get(String(existing.content_id)) as Record<string, unknown>;

    return NextResponse.json({ item: mapContentRow(updated) });
  } catch (err) {
    console.error("PATCH /api/content/[id] error:", err);
    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const db = getDb();
    const existing = db
      .prepare("SELECT content_id FROM office_content WHERE content_id = ? OR slug = ?")
      .get(id, id) as { content_id: string } | undefined;
    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    db.prepare("DELETE FROM office_content WHERE content_id = ?").run(existing.content_id);
    db.prepare("DELETE FROM bookmarks WHERE item_type = 'content' AND item_id = ?").run(existing.content_id);
    db.prepare("DELETE FROM recently_viewed WHERE item_type = 'content' AND item_id = ?").run(existing.content_id);
    return NextResponse.json({ deleted: true, content_id: existing.content_id });
  } catch (err) {
    console.error("DELETE /api/content/[id] error:", err);
    return NextResponse.json({ error: "Delete failed" }, { status: 500 });
  }
}
