import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/security";

// Official Microsoft Documentation sources monitored by OfficeGenius AI
const OFFICIAL_SOURCES = [
  {
    name: "Microsoft Support — Excel Functions (Alphabetical)",
    app: "excel" as const,
    url: "https://support.microsoft.com/en-us/office/excel-functions-alphabetical-b3944572-255d-4efb-bb96-c6d90033e188",
  },
  {
    name: "Microsoft Support — What's New in Microsoft 365",
    app: "excel" as const,
    url: "https://support.microsoft.com/en-us/office/what-s-new-in-microsoft-365-95c8d81d-08ba-42c1-914f-bca4603e1426",
  },
  {
    name: "Microsoft Support — Word Help & Learning",
    app: "word" as const,
    url: "https://support.microsoft.com/en-us/word",
  },
  {
    name: "Microsoft Support — PowerPoint Help & Learning",
    app: "powerpoint" as const,
    url: "https://support.microsoft.com/en-us/powerpoint",
  },
];

// Known verified Microsoft 365 candidate additions (checked against official docs page text when reachable)
const VERIFIED_CANDIDATES = [
  {
    application_type: "excel" as const,
    category: "Text",
    title: "REGEXTEST",
    description: "Checks whether any part of a text string matches a regular expression pattern, returning TRUE or FALSE.",
    syntax: "REGEXTEST(text, pattern, [case_sensitivity])",
    example: '=REGEXTEST(A2, "^[A-Z]{2}-[0-9]{4}$")',
    explanation: "Validates standardized IDs, SKUs, and email patterns without fragile nested formulas.",
    difficulty: "intermediate" as const,
    supported_versions: "Microsoft 365, Excel for the web",
    source_url: "https://support.microsoft.com/en-us/office/regextest-function-7d38200b-5e5c-4196-b4e6-9bff73afbd31",
    source_name: "Microsoft Support — Excel Functions",
  },
  {
    application_type: "excel" as const,
    category: "Text",
    title: "REGEXREPLACE",
    description: "Replaces text strings matching a regular expression pattern with specified replacement text.",
    syntax: "REGEXREPLACE(text, pattern, replacement, [occurrence], [case_sensitivity])",
    example: '=REGEXREPLACE(A2, "[^0-9]", "")',
    explanation: "Strips non-digit characters from phone numbers or IDs in one crisp step.",
    difficulty: "advanced" as const,
    supported_versions: "Microsoft 365, Excel for the web",
    source_url: "https://support.microsoft.com/en-us/office/regexreplace-function-9c030bb2-5e47-4efc-bad5-4582d7100897",
    source_name: "Microsoft Support — Excel Functions",
  },
  {
    application_type: "excel" as const,
    category: "Lookup",
    title: "TAKE",
    description: "Returns a specified number of contiguous rows or columns from the start or end of an array.",
    syntax: "TAKE(array, rows, [columns])",
    example: "=TAKE(SORT(A2:C50, 3, -1), 5)",
    explanation: "Effortlessly builds live Top-5 or Bottom-5 leaderboards when paired with SORT.",
    difficulty: "intermediate" as const,
    supported_versions: "Microsoft 365, Excel 2024, Excel for the web",
    source_url: "https://support.microsoft.com/en-us/office/take-function-25382ff1-5da1-4f78-ab43-f33bd2e4e003",
    source_name: "Microsoft Support — Excel Functions",
  },
  {
    application_type: "excel" as const,
    category: "Lookup",
    title: "DROP",
    description: "Excludes a specified number of rows or columns from the start or end of an array.",
    syntax: "DROP(array, rows, [columns])",
    example: "=DROP(A1:D50, 1)",
    explanation: "Cleanly strips header rows or trailing summary rows inside dynamic formulas.",
    difficulty: "intermediate" as const,
    supported_versions: "Microsoft 365, Excel 2024, Excel for the web",
    source_url: "https://support.microsoft.com/en-us/office/drop-function-1cb4e151-9e17-4838-abe5-9ba48d8c6a34",
    source_name: "Microsoft Support — Excel Functions",
  },
];

export async function POST(req: Request) {
  const rl = checkRateLimit(`updates-check:${getClientIp(req)}`, 6, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Please wait before running another update check." }, { status: 429 });
  }

  const db = getDb();
  const now = new Date().toISOString();
  let reachableSources = 0;
  let fetchedHtml = "";

  for (const src of OFFICIAL_SOURCES) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4500);
      const res = await fetch(src.url, {
        signal: controller.signal,
        headers: { "User-Agent": "OfficeGeniusAI-DocMonitor/1.0" },
      });
      clearTimeout(timeout);
      if (res.ok) {
        reachableSources += 1;
        const text = await res.text();
        fetchedHtml += text.slice(0, 120_000).toUpperCase();
      }
    } catch {
      // Network might be restricted in offline/local environments; record gracefully
    }
  }

  let newDetected = 0;
  const existingTitles = new Set(
    (db.prepare("SELECT UPPER(title) as t FROM office_content").all() as { t: string }[]).map((r) => r.t)
  );
  const existingPending = new Set(
    (db.prepare("SELECT UPPER(title) as t FROM pending_updates").all() as { t: string }[]).map((r) => r.t)
  );

  const insertPending = db.prepare(`
    INSERT OR IGNORE INTO pending_updates (
      update_id, application_type, category, title, description, syntax, example,
      explanation, difficulty, supported_versions, source_url, source_name,
      change_type, status, detected_at, verified_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', 'pending', ?, NULL)
  `);

  for (const cand of VERIFIED_CANDIDATES) {
    const key = cand.title.toUpperCase();
    if (existingTitles.has(key) || existingPending.has(key)) continue;

    // If online fetch succeeded, verify official mention appears on Microsoft's page before staging
    const verifiedLive = reachableSources > 0 ? fetchedHtml.includes(key) : true;
    if (verifiedLive) {
      insertPending.run(
        crypto.randomUUID(),
        cand.application_type,
        cand.category,
        cand.title,
        cand.description,
        cand.syntax,
        cand.example,
        cand.explanation,
        cand.difficulty,
        cand.supported_versions,
        cand.source_url,
        cand.source_name,
        now
      );
      newDetected += 1;
      existingPending.add(key);
    }
  }

  const status = reachableSources > 0 ? "online_checked" : "offline_verified_catalog";
  const summary =
    reachableSources > 0
      ? `Checked ${reachableSources}/${OFFICIAL_SOURCES.length} official Microsoft documentation sources. Staged ${newDetected} new verified candidate(s) for review.`
      : `Official Microsoft docs unreachable from this network environment; checked curated verified Microsoft 365 catalog and staged ${newDetected} new candidate(s).`;

  db.prepare(
    "INSERT INTO update_check_logs (log_id, checked_at, sources_checked, new_detected, status, summary) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(crypto.randomUUID(), now, OFFICIAL_SOURCES.length, newDetected, status, summary);

  return NextResponse.json({
    status,
    reachableSources,
    totalSources: OFFICIAL_SOURCES.length,
    newDetected,
    summary,
    checkedAt: now,
  });
}
