import { getDb, mapContentRow, mapFaqRow, mapTutorialRow } from "@/lib/db";
import type { AppType, OfficeContentItem, SearchResult, TutorialItem } from "@/lib/types";

// Natural-language intent expansion rules so plain-English and Hindi questions map accurately
const INTENT_RULES: {
  patterns: string[];
  boostTitles: string[];
  hint: string;
}[] = [
  {
    patterns: ["total salary", "find total", "add numbers", "grand total", "sum all", "kul vetan", "jodna", "total amount", "total sales"],
    boostTitles: ["SUM", "SUBTOTAL", "SUMIF", "SUMIFS"],
    hint: "Showing total & conditional sum functions for calculating totals.",
  },
  {
    patterns: ["employee salary using id", "lookup by id", "find salary", "search table", "match id", "id se salary", "lookup value", "fetch data"],
    boostTitles: ["XLOOKUP", "VLOOKUP", "INDEX", "MATCH"],
    hint: "Best lookup formulas for matching an ID to retrieve another column (XLOOKUP is recommended for M365/2021+).",
  },
  {
    patterns: ["percentage", "percent", "pratisat", "discount", "profit margin"],
    boostTitles: ["SUM", "ROUND", "TEXT", "IF"],
    hint: "Formula tip: =Part/Total formatted with Ctrl+Shift+% (for change: =(New-Old)/Old).",
  },
  {
    patterns: ["#value", "value error", "text to number", "stored as text"],
    boostTitles: ["VALUE", "TRIM", "IFERROR", "SUBSTITUTE"],
    hint: "#VALUE! usually happens when formulas mix text with numbers — check VALUE(), TRIM(), or IFERROR().",
  },
  {
    patterns: ["#n/a", "not found", "lookup error", "vlookup error", "na error"],
    boostTitles: ["IFNA", "IFERROR", "TRIM", "XLOOKUP"],
    hint: "#N/A means no exact match was found — try TRIM() for hidden spaces and wrap lookups in IFNA().",
  },
  {
    patterns: ["#div/0", "divide by zero", "division error"],
    boostTitles: ["IFERROR", "IF"],
    hint: "Wrap division formulas in =IFERROR(A2/B2, 0) to handle zero or blank denominators cleanly.",
  },
  {
    patterns: ["remove duplicate", "unique list", "distinct", "dropdown list"],
    boostTitles: ["UNIQUE", "Remove Duplicates", "Data Validation"],
    hint: "Use UNIQUE() for a live formula list or Data → Remove Duplicates for a one-time cleanup.",
  },
  {
    patterns: ["loan", "emi", "mortgage", "interest", "monthly payment", "sip"],
    boostTitles: ["PMT", "FV", "PV", "RATE", "NPER"],
    hint: "Excel's financial functions make EMI (=PMT) and SIP (=FV) calculations effortless.",
  },
  {
    patterns: ["split text", "split name", "separate column", "first name", "extract domain"],
    boostTitles: ["TEXTSPLIT", "TEXTBEFORE", "TEXTAFTER", "Flash Fill", "Text to Columns", "LEFT", "RIGHT"],
    hint: "Try Ctrl+E (Flash Fill) for quick one-off splits or TEXTSPLIT/TEXTBEFORE/TEXTAFTER for dynamic splits.",
  },
  {
    patterns: ["age", "years between", "working days", "business days", "experience", "tenure"],
    boostTitles: ["DATEDIF", "NETWORKDAYS", "WORKDAY", "TODAY"],
    hint: "Use DATEDIF() for exact age/tenure and NETWORKDAYS() to exclude weekends & holidays.",
  },
  {
    patterns: ["resume", "cv", "cover letter", "bio data"],
    boostTitles: ["Margins", "Styles", "Tables", "Hyperlinks", "Templates"],
    hint: "Use Narrow Margins (0.5\"), Heading Styles, clean borders, and export to PDF for ATS-friendly resumes.",
  },
  {
    patterns: ["certificate", "bulk letter", "personalized email", "multiple letters"],
    boostTitles: ["Mail Merge", "Templates", "Page Borders"],
    hint: "Connect Excel to Word using Mail Merge to auto-generate hundreds of personalized files.",
  },
  {
    patterns: ["animated presentation", "smooth animation", "keynote", "zoom slide", "transition"],
    boostTitles: ["Morph Transition", "Animations", "Transitions", "3D Models", "Advanced Presentation Techniques"],
    hint: "Duplicate slides and apply Morph Transition for ultra-smooth keynote-style animations.",
  },
  {
    patterns: ["logo every slide", "consistent footer", "branding deck"],
    boostTitles: ["Slide Master", "Themes and Templates", "Slide Layouts"],
    hint: "Place logos and global footers on the top Slide Master thumbnail (View → Slide Master).",
  },
  {
    patterns: ["table of contents", "chapter list", "page numbers", "thesis"],
    boostTitles: ["Table of Contents", "Styles", "Section Breaks", "Page Numbering"],
    hint: "Apply Heading 1/2/3 Styles first, then go to References → Table of Contents.",
  },
  {
    patterns: ["landscape one page", "rotate single page", "different header"],
    boostTitles: ["Section Breaks", "Orientation", "Headers and Footers"],
    hint: "Surround that page with Next Page Section Breaks, then change Orientation for that section only.",
  },
  {
    patterns: ["pivot", "summarize sales", "group data", "report"],
    boostTitles: ["Pivot Tables", "GROUPBY", "SUMIFS", "Excel Tables"],
    hint: "Pivot Tables (Insert → PivotTable) or GROUPBY() summarize thousands of rows in seconds.",
  },
  {
    patterns: ["hindi", "automatic salary", "payroll", "salary sheet"],
    boostTitles: ["SUM", "ROUND", "IF", "IFERROR", "Excel Tables", "SUBTOTAL"],
    hint: "Use Excel Tables (Ctrl+T) with SUM, IF, and ROUND to build an automatic salary sheet.",
  },
];

const STOP_WORDS = new Set([
  "how", "to", "do", "i", "in", "a", "an", "the", "of", "for", "and", "or",
  "is", "are", "can", "my", "me", "what", "which", "find", "get", "make",
  "create", "use", "using", "with", "on", "at", "by", "from", "should", "need",
  "want", "kaise", "kare", "karna", "hai", "ka", "ki", "ke", "excel", "word", "powerpoint",
]);

function tokenize(query: string): string[] {
  return query
    .toLowerCase()
    .replace(/[^a-z0-9#+/_ -]/g, " ")
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

export function runSmartSearch(
  rawQuery: string,
  options?: { app?: AppType | "all"; limit?: number }
): SearchResult {
  const db = getDb();
  const query = rawQuery.trim();
  const lower = query.toLowerCase();
  const appFilter = options?.app && options.app !== "all" ? options.app : null;
  const limit = Math.min(Math.max(options?.limit ?? 30, 1), 100);

  if (!query) {
    return { content: [], tutorials: [], faqs: [], query: "", total: 0, intent_hint: null };
  }

  // Detect matching natural-language intent rules
  const boostedTitles = new Map<string, number>();
  let intentHint: string | null = null;
  for (const rule of INTENT_RULES) {
    if (rule.patterns.some((p) => lower.includes(p))) {
      if (!intentHint) intentHint = rule.hint;
      rule.boostTitles.forEach((title, idx) => {
        const key = title.toUpperCase();
        const boost = Math.max(40, 110 - idx * 15);
        boostedTitles.set(key, Math.max(boostedTitles.get(key) ?? 0, boost));
      });
    }
  }

  // Allow app-name detection in query text gently without hard-excluding
  const tokens = tokenize(query);
  const rawContentRows = (appFilter
    ? db.prepare("SELECT * FROM office_content WHERE application_type = ?").all(appFilter)
    : db.prepare("SELECT * FROM office_content").all()) as Record<string, unknown>[];

  const scoredContent: (OfficeContentItem & { score: number; match_reason: string })[] = [];

  for (const row of rawContentRows) {
    const item = mapContentRow(row);
    const titleLower = item.title.toLowerCase();
    const titleUpper = item.title.toUpperCase();
    const descLower = item.description.toLowerCase();
    const explLower = item.explanation.toLowerCase();
    const catLower = item.category.toLowerCase();
    const syntaxLower = (item.syntax ?? "").toLowerCase();
    const keywordsLower = item.keywords.map((k) => k.toLowerCase());
    const exampleLower = (item.example ?? "").toLowerCase();

    let score = 0;
    let reason = "";

    const intentBoost = boostedTitles.get(titleUpper) ?? 0;
    if (intentBoost > 0) {
      score += intentBoost;
      reason = "Recommended for your goal";
    }

    if (titleLower === lower) {
      score += 200;
      reason = "Exact match";
    } else if (titleLower.startsWith(lower)) {
      score += 120;
      reason = reason || "Title prefix match";
    } else if (titleLower.includes(lower)) {
      score += 80;
      reason = reason || "Title match";
    }

    if (keywordsLower.some((k) => k === lower || lower.includes(k))) {
      score += 55;
      reason = reason || "Keyword match";
    }

    if (descLower.includes(lower) || exampleLower.includes(lower)) {
      score += 32;
      reason = reason || "Description/example match";
    }

    for (const tok of tokens) {
      if (titleLower === tok) score += 65;
      else if (titleLower.includes(tok)) score += 30;
      if (keywordsLower.some((k) => k.includes(tok))) score += 22;
      if (catLower.includes(tok)) score += 14;
      if (syntaxLower.includes(tok)) score += 12;
      if (descLower.includes(tok)) score += 10;
      if (explLower.includes(tok)) score += 6;
      if (exampleLower.includes(tok)) score += 5;
    }

    // Small popularity nudge when tied
    if (score > 0 && item.is_popular) score += 4;

    if (score > 0) {
      scoredContent.push({ ...item, score, match_reason: reason || "Relevant match" });
    }
  }

  scoredContent.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));

  // Search tutorials
  const rawTutRows = (appFilter
    ? db.prepare("SELECT * FROM tutorials WHERE application_type = ?").all(appFilter)
    : db.prepare("SELECT * FROM tutorials").all()) as Record<string, unknown>[];

  const scoredTutorials: (TutorialItem & { score: number })[] = [];
  for (const row of rawTutRows) {
    const tut = mapTutorialRow(row);
    const haystack = `${tut.title} ${tut.summary} ${tut.category} ${tut.example ?? ""}`.toLowerCase();
    let score = 0;
    if (haystack.includes(lower)) score += 60;
    for (const tok of tokens) {
      if (tut.title.toLowerCase().includes(tok)) score += 28;
      if (haystack.includes(tok)) score += 10;
    }
    if (score > 0) scoredTutorials.push({ ...tut, score });
  }
  scoredTutorials.sort((a, b) => b.score - a.score);

  // Search FAQs
  const rawFaqRows = (appFilter
    ? db.prepare("SELECT * FROM faqs WHERE application_type = ?").all(appFilter)
    : db.prepare("SELECT * FROM faqs").all()) as Record<string, unknown>[];

  const matchedFaqs = rawFaqRows
    .map(mapFaqRow)
    .filter((f) => {
      const hay = `${f.question} ${f.answer}`.toLowerCase();
      return hay.includes(lower) || tokens.some((t) => hay.includes(t));
    })
    .slice(0, 8);

  const topContent = scoredContent.slice(0, limit);
  const topTutorials = scoredTutorials.slice(0, 10);

  return {
    content: topContent,
    tutorials: topTutorials,
    faqs: matchedFaqs,
    query,
    total: scoredContent.length + scoredTutorials.length + matchedFaqs.length,
    intent_hint: intentHint,
  };
}

export function getSearchSuggestions(rawQuery: string): string[] {
  const q = rawQuery.trim().toLowerCase();
  const db = getDb();

  if (!q) {
    return [
      "Find total salary",
      "Find employee salary using ID",
      "XLOOKUP",
      "VLOOKUP",
      "Pivot Tables",
      "How to fix #VALUE! error",
      "Mail Merge",
      "Morph Transition",
    ];
  }

  const rows = db
    .prepare(
      "SELECT title, application_type FROM office_content WHERE LOWER(title) LIKE ? OR LOWER(keywords) LIKE ? ORDER BY is_popular DESC, title ASC LIMIT 8"
    )
    .all(`%${q}%`, `%${q}%`) as { title: string; application_type: string }[];

  const tutRows = db
    .prepare("SELECT title FROM tutorials WHERE LOWER(title) LIKE ? LIMIT 3")
    .all(`%${q}%`) as { title: string }[];

  const suggestions = new Set<string>();
  for (const r of rows) suggestions.add(r.title);
  for (const t of tutRows) suggestions.add(t.title);

  // Add smart natural-language suggestions matching the prefix
  const smartPrompts = [
    "Find total salary",
    "Find employee salary using ID",
    "Calculate percentage in Excel",
    "Remove duplicates keeping unique values",
    "Create an automatic salary sheet",
    "Create a professional resume in Word",
    "Make an animated presentation in PowerPoint",
    "Fix #VALUE! error in Excel",
    "Fix #N/A lookup error",
    "Add page numbers starting at chapter 1",
  ];
  for (const sp of smartPrompts) {
    if (sp.toLowerCase().includes(q) && suggestions.size < 10) {
      suggestions.add(sp);
    }
  }

  return Array.from(suggestions).slice(0, 8);
}
