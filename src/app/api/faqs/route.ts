import { NextResponse } from "next/server";
import { getDb, mapFaqRow } from "@/lib/db";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const app = searchParams.get("app");
    const db = getDb();
    const rows = (app && ["excel", "word", "powerpoint"].includes(app)
      ? db.prepare("SELECT * FROM faqs WHERE application_type = ? ORDER BY created_at ASC").all(app)
      : db.prepare("SELECT * FROM faqs ORDER BY application_type ASC, created_at ASC").all()) as Record<string, unknown>[];

    return NextResponse.json({ items: rows.map(mapFaqRow) });
  } catch (err) {
    console.error("GET /api/faqs error:", err);
    return NextResponse.json({ error: "Failed to load FAQs" }, { status: 500 });
  }
}
