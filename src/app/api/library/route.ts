import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { attachGuestCookie, getOwnerContext } from "@/lib/auth";
import { getDb, mapContentRow, mapQuestionRow, mapTutorialRow } from "@/lib/db";

const LibraryActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("toggle_bookmark"),
    itemType: z.enum(["content", "tutorial", "question"]),
    itemId: z.string().min(1),
  }),
  z.object({
    action: z.literal("save_question"),
    questionId: z.string().min(1),
    saved: z.boolean(),
  }),
  z.object({
    action: z.literal("create_collection"),
    name: z.string().min(1).max(60),
    description: z.string().max(240).optional(),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  }),
  z.object({
    action: z.literal("add_to_collection"),
    collectionId: z.string().min(1),
    itemType: z.enum(["content", "tutorial", "question"]),
    itemId: z.string().min(1),
  }),
  z.object({
    action: z.literal("remove_from_collection"),
    collectionId: z.string().min(1),
    itemType: z.enum(["content", "tutorial", "question"]),
    itemId: z.string().min(1),
  }),
]);

export async function GET() {
  try {
    const ctx = await getOwnerContext();
    const db = getDb();

    const bookmarkRows = db
      .prepare("SELECT * FROM bookmarks WHERE owner_id = ? ORDER BY created_at DESC")
      .all(ctx.ownerId) as { bookmark_id: string; item_type: string; item_id: string; created_at: string }[];

    const contentIds = bookmarkRows.filter((b) => b.item_type === "content").map((b) => b.item_id);
    const tutIds = bookmarkRows.filter((b) => b.item_type === "tutorial").map((b) => b.item_id);
    const qIds = bookmarkRows.filter((b) => b.item_type === "question").map((b) => b.item_id);

    const bookmarkedContent =
      contentIds.length > 0
        ? (db
            .prepare(`SELECT * FROM office_content WHERE content_id IN (${contentIds.map(() => "?").join(",")})`)
            .all(...contentIds) as Record<string, unknown>[]).map(mapContentRow)
        : [];

    const bookmarkedTutorials =
      tutIds.length > 0
        ? (db
            .prepare(`SELECT * FROM tutorials WHERE tutorial_id IN (${tutIds.map(() => "?").join(",")})`)
            .all(...tutIds) as Record<string, unknown>[]).map(mapTutorialRow)
        : [];

    const savedQuestions = (db
      .prepare(
        `SELECT * FROM user_questions WHERE owner_id = ? AND (is_saved = 1 ${
          qIds.length > 0 ? `OR question_id IN (${qIds.map(() => "?").join(",")})` : ""
        }) ORDER BY created_at DESC`
      )
      .all(ctx.ownerId, ...qIds) as Record<string, unknown>[]).map(mapQuestionRow);

    const collectionRows = db
      .prepare(`
        SELECT c.*, (SELECT COUNT(*) FROM collection_items ci WHERE ci.collection_id = c.collection_id) as item_count
        FROM collections c
        WHERE c.owner_id = ?
        ORDER BY c.created_at DESC
      `)
      .all(ctx.ownerId) as Record<string, unknown>[];

    const collectionItems = db
      .prepare(`
        SELECT ci.collection_id, ci.item_type, ci.item_id, ci.added_at
        FROM collection_items ci
        JOIN collections c ON c.collection_id = ci.collection_id
        WHERE c.owner_id = ?
      `)
      .all(ctx.ownerId) as { collection_id: string; item_type: string; item_id: string; added_at: string }[];

    const recentRows = db
      .prepare(`
        SELECT rv.item_type, rv.item_id, rv.viewed_at, oc.title, oc.slug, oc.application_type, oc.category, oc.difficulty
        FROM recently_viewed rv
        JOIN office_content oc ON rv.item_type = 'content' AND rv.item_id = oc.content_id
        WHERE rv.owner_id = ?
        ORDER BY rv.viewed_at DESC
        LIMIT 12
      `)
      .all(ctx.ownerId) as Record<string, unknown>[];

    const searchHistory = db
      .prepare("SELECT * FROM search_history WHERE owner_id = ? ORDER BY timestamp DESC LIMIT 20")
      .all(ctx.ownerId) as Record<string, unknown>[];

    const res = NextResponse.json({
      bookmarkIds: bookmarkRows.map((b) => `${b.item_type}:${b.item_id}`),
      bookmarkedContent,
      bookmarkedTutorials,
      savedQuestions,
      collections: collectionRows.map((c) => ({
        collection_id: String(c.collection_id),
        name: String(c.name),
        description: c.description ? String(c.description) : null,
        color: String(c.color),
        created_at: String(c.created_at),
        item_count: Number(c.item_count),
        items: collectionItems.filter((ci) => ci.collection_id === String(c.collection_id)),
      })),
      recentlyViewed: recentRows,
      searchHistory,
    });
    return attachGuestCookie(res, ctx.newGuestId);
  } catch (err) {
    console.error("GET /api/library error:", err);
    return NextResponse.json({ error: "Failed to load library" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = LibraryActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid library action" }, { status: 400 });
    }

    const ctx = await getOwnerContext();
    const db = getDb();
    const now = new Date().toISOString();
    const data = parsed.data;

    let result: Record<string, unknown> = { ok: true };

    if (data.action === "toggle_bookmark") {
      const existing = db
        .prepare("SELECT bookmark_id FROM bookmarks WHERE owner_id = ? AND item_type = ? AND item_id = ?")
        .get(ctx.ownerId, data.itemType, data.itemId) as { bookmark_id: string } | undefined;
      if (existing) {
        db.prepare("DELETE FROM bookmarks WHERE bookmark_id = ?").run(existing.bookmark_id);
        result = { bookmarked: false };
      } else {
        db.prepare(
          "INSERT INTO bookmarks (bookmark_id, owner_id, user_id, item_type, item_id, created_at) VALUES (?, ?, ?, ?, ?, ?)"
        ).run(crypto.randomUUID(), ctx.ownerId, ctx.user?.user_id ?? null, data.itemType, data.itemId, now);
        result = { bookmarked: true };
      }
    } else if (data.action === "save_question") {
      db.prepare("UPDATE user_questions SET is_saved = ? WHERE question_id = ? AND owner_id = ?").run(
        data.saved ? 1 : 0,
        data.questionId,
        ctx.ownerId
      );
      result = { saved: data.saved };
    } else if (data.action === "create_collection") {
      const id = crypto.randomUUID();
      db.prepare(
        "INSERT INTO collections (collection_id, owner_id, user_id, name, description, color, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
      ).run(id, ctx.ownerId, ctx.user?.user_id ?? null, data.name, data.description ?? null, data.color ?? "#6366f1", now);
      result = { collection_id: id, name: data.name };
    } else if (data.action === "add_to_collection") {
      const owns = db
        .prepare("SELECT 1 FROM collections WHERE collection_id = ? AND owner_id = ?")
        .get(data.collectionId, ctx.ownerId);
      if (!owns) return NextResponse.json({ error: "Collection not found" }, { status: 404 });
      db.prepare(
        "INSERT OR IGNORE INTO collection_items (id, collection_id, item_type, item_id, added_at) VALUES (?, ?, ?, ?, ?)"
      ).run(crypto.randomUUID(), data.collectionId, data.itemType, data.itemId, now);
      result = { added: true };
    } else if (data.action === "remove_from_collection") {
      const owns = db
        .prepare("SELECT 1 FROM collections WHERE collection_id = ? AND owner_id = ?")
        .get(data.collectionId, ctx.ownerId);
      if (!owns) return NextResponse.json({ error: "Collection not found" }, { status: 404 });
      db.prepare(
        "DELETE FROM collection_items WHERE collection_id = ? AND item_type = ? AND item_id = ?"
      ).run(data.collectionId, data.itemType, data.itemId);
      result = { removed: true };
    }

    const res = NextResponse.json(result);
    return attachGuestCookie(res, ctx.newGuestId);
  } catch (err) {
    console.error("POST /api/library error:", err);
    return NextResponse.json({ error: "Library action failed" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type");
    const id = searchParams.get("id");
    const ctx = await getOwnerContext();
    const db = getDb();

    if (type === "search_history") {
      db.prepare("DELETE FROM search_history WHERE owner_id = ?").run(ctx.ownerId);
    } else if (type === "collection" && id) {
      db.prepare("DELETE FROM collections WHERE collection_id = ? AND owner_id = ?").run(id, ctx.ownerId);
    } else if (type === "recently_viewed") {
      db.prepare("DELETE FROM recently_viewed WHERE owner_id = ?").run(ctx.ownerId);
    } else {
      return NextResponse.json({ error: "Invalid delete target" }, { status: 400 });
    }

    const res = NextResponse.json({ deleted: true });
    return attachGuestCookie(res, ctx.newGuestId);
  } catch (err) {
    console.error("DELETE /api/library error:", err);
    return NextResponse.json({ error: "Failed to delete" }, { status: 500 });
  }
}
