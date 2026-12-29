import { GoogleGenAI } from "@google/genai";
import { runSmartSearch } from "@/lib/search";
import type { AppType, StructuredPhotoSolution } from "@/lib/types";

const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-helium";

export function isAiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== "your_gemini_api_key_here" && key.length > 10);
}

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "your_gemini_api_key_here") {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }
  return new GoogleGenAI({ apiKey });
}

const TUTOR_SYSTEM_INSTRUCTION = `You are OfficeGenius AI, a world-class Microsoft Office tutor covering Microsoft Excel, Microsoft Word, and Microsoft PowerPoint.
Guidelines:
- Understand simple English AND Hindi (Hinglish or Devanagari). If the user asks in Hindi or Hinglish, reply warmly in clear Hindi/Hinglish (keeping formula names like =XLOOKUP() and menu names like Insert → PivotTable in exact English so users can follow them in Office).
- Explain concepts in friendly, beginner-accessible language with crisp formatting (headings, bullet steps, bold key menu paths).
- Always include exact verified Microsoft Office formulas, syntax, and realistic practical examples.
- When helpful, include a small sample table/dataset in Markdown so learners can try it immediately.
- Mention alternative solutions (e.g., XLOOKUP for M365 vs INDEX/MATCH for older Excel).
- Ask a brief clarifying question when the user's spreadsheet layout, Office version, or goal is ambiguous.
- Never invent non-existent Excel functions or fake Office buttons. Stick strictly to official Microsoft documentation behavior.`;

const PHOTO_SOLVER_SYSTEM_INSTRUCTION = `You are OfficeGenius AI's Photo & Screenshot Problem Solver for Microsoft Excel, Microsoft Word, and Microsoft PowerPoint.
Perform careful OCR and visual inspection of the uploaded image (screenshot, photo of monitor, formula bar, error dialog, ribbon, slide, or Word page).
Respond ONLY with a valid JSON object matching this exact schema (no markdown code fences around JSON):
{
  "detected_app": "excel" | "word" | "powerpoint" | "general",
  "problem": "Exact concise description of the problem or error visible in the image (e.g., Excel is showing a #VALUE! error in cell D5).",
  "reason": "Clear explanation of why this error/issue occurred based on what is actually visible.",
  "solution_summary": "One-sentence summary of the correct fix.",
  "steps": ["Step 1...", "Step 2...", "Step 3...", "Step 4..."],
  "formula_or_method": "Exact corrected formula or menu path (e.g., =IFERROR(VALUE(B2)*C2, 0)).",
  "practical_example": "Short concrete before/after practical example.",
  "prevention": "How to avoid this issue in the future.",
  "confidence_note": "Brief note if image is blurry or certain cells are cut off."
}
Never fabricate cell contents you cannot read; clearly mention uncertainty in confidence_note if the photo is cropped or blurry.`;

function formatPhotoFallbackText(sol: StructuredPhotoSolution): string {
  return [
    `**Problem:** ${sol.problem}`,
    `**Reason:** ${sol.reason}`,
    `**Solution:** ${sol.solution_summary}`,
    `**Steps:**\n${sol.steps.map((s, i) => `${i + 1}. ${s}`).join("\n")}`,
    `**Formula / Method:** \`${sol.formula_or_method}\``,
    `**Example:** ${sol.practical_example}`,
    `**How to avoid next time:** ${sol.prevention}`,
  ].join("\n\n");
}

function buildKnowledgeBaseSummary(query: string, language: "en" | "hi"): string {
  const results = runSmartSearch(query, { limit: 4 });
  const heading =
    language === "hi"
      ? "⚠️ **Live Gemini AI abhi configure nahi hai** (`GEMINI_API_KEY` `.env.local` mein add nahi hai).\n\nLekin yahan OfficeGenius AI ke verified Microsoft Office database se aapke sawal ke sabse accurate results hain:"
      : "⚠️ **Live Gemini AI is not configured yet** (add `GEMINI_API_KEY` to `.env.local` and restart the server to enable full conversational AI & vision OCR).\n\nIn the meantime, here are verified answers directly from the OfficeGenius AI knowledge base matching your question:";

  if (results.content.length === 0 && results.tutorials.length === 0) {
    return `${heading}\n\nNo direct keyword match was found in the local knowledge base for "${query}". Try searching simpler keywords like \`SUM\`, \`XLOOKUP\`, \`VLOOKUP\`, \`Mail Merge\`, \`Morph Transition\`, or configure \`GEMINI_API_KEY\` for full AI tutoring.`;
  }

  const parts: string[] = [heading];
  if (results.intent_hint) {
    parts.push(`💡 **Quick tip:** ${results.intent_hint}`);
  }
  for (const item of results.content) {
    parts.push(
      `### ${item.title} (${item.application_type.toUpperCase()} — ${item.category})\n` +
        `${item.description}\n` +
        (item.syntax ? `- **Syntax:** \`${item.syntax}\`\n` : "") +
        (item.example ? `- **Example:** \`${item.example}\`${item.example_result ? ` → ${item.example_result}` : ""}\n` : "") +
        (item.where_to_find ? `- **Where to find:** ${item.where_to_find}\n` : "") +
        `- **Why it helps:** ${item.explanation}`
    );
  }
  for (const tut of results.tutorials.slice(0, 2)) {
    parts.push(`### Tutorial: ${tut.title}\n${tut.summary}\n${tut.steps.map((s, idx) => `${idx + 1}. **${s.title}** — ${s.detail}`).join("\n")}`);
  }
  return parts.join("\n\n");
}

export async function askOfficeTutor(params: {
  message: string;
  language: "en" | "hi";
  previousInteractionId?: string | null;
  appContext?: AppType | "general";
}): Promise<{
  reply: string;
  interactionId: string | null;
  aiConfigured: boolean;
  relatedContentSlugs: string[];
}> {
  const related = runSmartSearch(params.message, {
    app: params.appContext && params.appContext !== "general" ? params.appContext : "all",
    limit: 4,
  }).content.map((c) => c.slug);

  if (!isAiConfigured()) {
    return {
      reply: buildKnowledgeBaseSummary(params.message, params.language),
      interactionId: null,
      aiConfigured: false,
      relatedContentSlugs: related,
    };
  }

  const ai = getClient();
  const langNote =
    params.language === "hi"
      ? "The user prefers Hindi/Hinglish explanations. Keep Excel/Word/PowerPoint menu labels and formulas in English."
      : "Respond in clear, beginner-friendly English (unless the user writes in Hindi, in which case match their language).";

  const interaction = await ai.interactions.create({
    model: DEFAULT_MODEL,
    system_instruction: `${TUTOR_SYSTEM_INSTRUCTION}\n\n${langNote}\nActive app focus: ${params.appContext ?? "general"}.`,
    input: params.message,
    ...(params.previousInteractionId ? { previous_interaction_id: params.previousInteractionId } : {}),
    store: true,
  });

  return {
    reply: interaction.output_text?.trim() || "I could not generate a response for that prompt. Please rephrase your question.",
    interactionId: interaction.id ?? null,
    aiConfigured: true,
    relatedContentSlugs: related,
  };
}

export async function analyzeOfficeImage(params: {
  base64Data: string;
  mimeType: string;
  userQuestion: string;
  language: "en" | "hi";
}): Promise<{
  reply: string;
  structured: StructuredPhotoSolution | null;
  interactionId: string | null;
  aiConfigured: boolean;
}> {
  if (!isAiConfigured()) {
    const matched = runSmartSearch(params.userQuestion || "error value", { limit: 3 });
    const structured: StructuredPhotoSolution = {
      detected_app: "general",
      problem: "AI Vision analysis requires a Gemini API key (`GEMINI_API_KEY`) to read your uploaded screenshot.",
      reason: "Your image was validated and securely uploaded to the server, but no `GEMINI_API_KEY` is currently set in `.env.local`.",
      solution_summary: "Add your Gemini API key to `.env.local` (see `.env.example`) and restart the server to activate OCR + Vision diagnosis.",
      steps: [
        "Copy `.env.example` to `.env.local` in the project root.",
        "Create a free API key at https://aistudio.google.com/apikey and set `GEMINI_API_KEY=...`.",
        "Restart `npm run dev` (or redeploy on Vercel/your host).",
        "Re-run analysis on this uploaded screenshot for full OCR + 7-step diagnosis.",
        ...(matched.content.length > 0
          ? [`Related KB guides you can check right now: ${matched.content.map((c) => c.title).join(", ")}.`]
          : []),
      ],
      formula_or_method: matched.content[0]?.syntax || "Set GEMINI_API_KEY in .env.local",
      practical_example: matched.content[0]?.example || "Once enabled, upload any Excel #VALUE!/#N/A screenshot, Word layout bug, or PowerPoint dialog.",
      prevention: "Always keep API keys strictly in server environment variables — never in NEXT_PUBLIC_ variables.",
      confidence_note: "Offline diagnostic notice — image OCR has not run yet.",
    };
    return {
      reply: formatPhotoFallbackText(structured),
      structured,
      interactionId: null,
      aiConfigured: false,
    };
  }

  const ai = getClient();
  const promptText = [
    params.userQuestion.trim()
      ? `User question about this screenshot: ${params.userQuestion.trim()}`
      : "Analyze this Microsoft Office screenshot/photo, read any visible text/formulas/errors using OCR, and diagnose the issue.",
    params.language === "hi"
      ? "Write all explanation text in simple Hindi/Hinglish while keeping Excel formulas and menu names in English. Output ONLY valid JSON."
      : "Write all explanation text in clear, beginner-friendly English. Output ONLY valid JSON.",
  ].join("\n\n");

  const interaction = await ai.interactions.create({
    model: DEFAULT_MODEL,
    system_instruction: PHOTO_SOLVER_SYSTEM_INSTRUCTION,
    input: [
      {
        type: "image",
        mime_type: params.mimeType,
        data: params.base64Data,
      },
      {
        type: "text",
        text: promptText,
      },
    ],
    store: true,
  });

  const rawText = (interaction.output_text ?? "").trim();
  let parsed: StructuredPhotoSolution | null = null;
  try {
    const cleaned = rawText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
    const obj = JSON.parse(cleaned) as Partial<StructuredPhotoSolution>;
    if (obj.problem && obj.solution_summary && Array.isArray(obj.steps)) {
      parsed = {
        detected_app: obj.detected_app ?? "general",
        problem: String(obj.problem),
        reason: String(obj.reason ?? ""),
        solution_summary: String(obj.solution_summary),
        steps: obj.steps.map(String),
        formula_or_method: String(obj.formula_or_method ?? ""),
        practical_example: String(obj.practical_example ?? ""),
        prevention: String(obj.prevention ?? ""),
        confidence_note: obj.confidence_note ? String(obj.confidence_note) : undefined,
      };
    }
  } catch {
    parsed = null;
  }

  return {
    reply: parsed ? formatPhotoFallbackText(parsed) : rawText || "Unable to analyze the image. Please try a clearer screenshot.",
    structured: parsed,
    interactionId: interaction.id ?? null,
    aiConfigured: true,
  };
}
