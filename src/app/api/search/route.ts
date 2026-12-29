import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { attachGuestCookie, getOwnerContext } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getSearchSuggestions, runSmartSearch } from "@/lib/search";
import { checkRateLimit, getClientIp } from "@/lib/security";
import type { AppType } from "@/lib/types";

export async function GET(req: Request) {
  const rl = checkRateLimit(`search:${getClientIp(req)}`, 120, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests. Please slow down." }, { status: 429 });
  }

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim().slice(0, 200);
  const suggest = searchParams.get("suggest") === "1";
  const appParam = searchParams.get("app") ?? "all";
  const app = (["excel", "word", "powerpoint", "all"].includes(appParam) ? appParam : "all") as AppType | "all";
  const limit = Number(searchParams.get("limit") ?? "30");

  if (suggest) {
    const suggestions = getSearchSuggestions(q);
    return NextResponse.json({ suggestions });
  }

  if (!q) {
    return NextResponse.json({ content: [], tutorials: [], faqs: [], query: "", total: 0, intent_hint: null });
  }

  try {
    const result = runSmartSearch(q, { app, limit: Number.isFinite(limit) ? limit : 30 });
    const ctx = await getOwnerContext();

    // Persist search history when user explicitly executes search (skip trivial 1-char typing)
    if (q.length >= 2 && searchParams.get("track") !== "0") {
      const db = getDb();
      db.prepare(
        "INSERT INTO search_history (search_id, owner_id, search_query, application_filter, result_count, timestamp) VALUES (?, ?, ?, ?, ?, ?)"
      ).run(crypto.randomUUID(), ctx.ownerId, q, app, result.total, new Date().toISOString());
    }

    const res = NextResponse.json(result);
    return attachGuestCookie(res, ctx.newGuestId);
  } catch (err) {
    console.error("Search error:", err);
    return NextResponse.json({ error: "Search failed" }, { status: 500 });
  }
}
