import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { analyzeOfficeImage } from "@/lib/ai";
import { attachGuestCookie, getOwnerContext } from "@/lib/auth";
import { getDb, mapQuestionRow } from "@/lib/db";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  checkRateLimit,
  detectImageTypeFromBytes,
  getClientIp,
  getMaxUploadBytes,
  getUploadDir,
  makeSafeUploadFilename,
} from "@/lib/security";

export async function GET() {
  try {
    const ctx = await getOwnerContext();
    const db = getDb();
    const rows = db
      .prepare(
        "SELECT * FROM user_questions WHERE owner_id = ? AND mode = 'photo_solver' ORDER BY created_at DESC LIMIT 20"
      )
      .all(ctx.ownerId) as Record<string, unknown>[];

    const res = NextResponse.json({ history: rows.map(mapQuestionRow) });
    return attachGuestCookie(res, ctx.newGuestId);
  } catch (err) {
    console.error("GET /api/ai/solve-image error:", err);
    return NextResponse.json({ error: "Failed to load solver history" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const rl = checkRateLimit(`ai-photo:${getClientIp(req)}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit exceeded. Try again in ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  try {
    const formData = await req.formData();
    const file = formData.get("image");
    const questionRaw = String(formData.get("question") ?? "").trim().slice(0, 1200);
    const language = String(formData.get("language") ?? "en") === "hi" ? "hi" : "en";

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Please attach an image file (PNG, JPG, WebP, or GIF)." }, { status: 400 });
    }

    const maxBytes = getMaxUploadBytes();
    if (file.size === 0 || file.size > maxBytes) {
      return NextResponse.json(
        { error: `Image must be between 1 byte and ${Math.round(maxBytes / (1024 * 1024))} MB.` },
        { status: 400 }
      );
    }

    if (file.type && !ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Unsupported file format. Please upload PNG, JPEG, WebP, or GIF." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const detected = detectImageTypeFromBytes(buffer);
    if (!detected) {
      return NextResponse.json(
        { error: "File contents do not match a valid PNG, JPEG, WebP, or GIF image." },
        { status: 400 }
      );
    }

    // Store securely on server disk with randomized safe filename
    const uploadDir = getUploadDir();
    fs.mkdirSync(uploadDir, { recursive: true });
    const filename = makeSafeUploadFilename(detected.ext);
    const filePath = path.join(uploadDir, filename);
    fs.writeFileSync(filePath, buffer);
    const publicImageUrl = `/api/uploads/${filename}`;

    // Analyze via Gemini Vision + OCR
    const aiResult = await analyzeOfficeImage({
      base64Data: buffer.toString("base64"),
      mimeType: detected.mime,
      userQuestion: questionRaw,
      language,
    });

    const ctx = await getOwnerContext();
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const appType =
      aiResult.structured?.detected_app &&
      ["excel", "word", "powerpoint"].includes(aiResult.structured.detected_app)
        ? aiResult.structured.detected_app
        : "general";

    const db = getDb();
    db.prepare(`
      INSERT INTO user_questions (
        question_id, owner_id, user_id, mode, application_type, question,
        image_url, ai_response, structured_response, interaction_id, language, is_saved, created_at
      ) VALUES (?, ?, ?, 'photo_solver', ?, ?, ?, ?, ?, ?, ?, 0, ?)
    `).run(
      id,
      ctx.ownerId,
      ctx.user?.user_id ?? null,
      appType,
      questionRaw || "Analyze uploaded Office screenshot",
      publicImageUrl,
      aiResult.reply,
      aiResult.structured ? JSON.stringify(aiResult.structured) : null,
      aiResult.interactionId,
      language,
      now
    );

    const saved = db.prepare("SELECT * FROM user_questions WHERE question_id = ?").get(id) as Record<string, unknown>;
    const res = NextResponse.json({
      item: mapQuestionRow(saved),
      aiConfigured: aiResult.aiConfigured,
    });
    return attachGuestCookie(res, ctx.newGuestId);
  } catch (err) {
    console.error("POST /api/ai/solve-image error:", err);
    return NextResponse.json(
      { error: "Failed to analyze the uploaded image. Please verify the image and API configuration." },
      { status: 500 }
    );
  }
}
