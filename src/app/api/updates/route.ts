import { NextResponse } from "next/server";
import { getDb, mapContentRow, mapPendingUpdateRow } from "@/lib/db";

export async function GET() {
  try {
    const db = getDb();
    const pendingRows = db
      .prepare("SELECT * FROM pending_updates ORDER BY CASE status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END, detected_at DESC")
      .all() as Record<string, unknown>[];

    const recentPublishedRows = db
      .prepare("SELECT * FROM office_content WHERE is_recent = 1 ORDER BY updated_at DESC LIMIT 18")
      .all() as Record<string, unknown>[];

    const logRows = db
      .prepare("SELECT * FROM update_check_logs ORDER BY checked_at DESC LIMIT 10")
      .all() as Record<string, unknown>[];

    return NextResponse.json({
      pendingUpdates: pendingRows.map(mapPendingUpdateRow),
      recentlyPublished: recentPublishedRows.map(mapContentRow),
      logs: logRows,
    });
  } catch (err) {
    console.error("GET /api/updates error:", err);
    return NextResponse.json({ error: "Failed to load updates" }, { status: 500 });
  }
}
