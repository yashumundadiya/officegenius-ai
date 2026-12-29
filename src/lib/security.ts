import crypto from "node:crypto";
import path from "node:path";

// Simple sliding-window in-memory rate limiter (swap for Redis/Upstash in multi-instance cloud deploys)
const buckets = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  maxRequests = 40,
  windowMs = 60_000
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const now = Date.now();
  const existing = (buckets.get(key) ?? []).filter((ts) => now - ts < windowMs);
  if (existing.length >= maxRequests) {
    const oldest = existing[0] ?? now;
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000)),
    };
  }
  existing.push(now);
  buckets.set(key, existing);
  // Keep memory bounded
  if (buckets.size > 5000) {
    const firstKey = buckets.keys().next().value;
    if (firstKey) buckets.delete(firstKey);
  }
  return { allowed: true, remaining: maxRequests - existing.length, retryAfterSeconds: 0 };
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "local";
}

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

export function getMaxUploadBytes(): number {
  const envVal = Number(process.env.MAX_UPLOAD_BYTES);
  if (Number.isFinite(envVal) && envVal >= 100_000 && envVal <= 20_000_000) return envVal;
  return 8 * 1024 * 1024; // 8 MB default
}

/**
 * Validates actual file header magic bytes rather than trusting MIME or extension alone.
 */
export function detectImageTypeFromBytes(buf: Buffer): { mime: string; ext: string } | null {
  if (buf.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { mime: "image/png", ext: "png" };
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }
  // GIF: 47 49 46 38
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) {
    return { mime: "image/gif", ext: "gif" };
  }
  // WEBP: RIFF....WEBP
  if (
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WEBP"
  ) {
    return { mime: "image/webp", ext: "webp" };
  }
  return null;
}

export function getUploadDir(): string {
  const configured = process.env.UPLOAD_DIR;
  if (configured) {
    return path.isAbsolute(configured) ? configured : path.join(process.cwd(), configured);
  }
  if (process.env.VERCEL) {
    return "/tmp/officegenius/uploads";
  }
  return path.join(process.cwd(), "data", "uploads");
}

export function makeSafeUploadFilename(ext: string): string {
  return `${Date.now()}-${crypto.randomBytes(12).toString("hex")}.${ext}`;
}

export function isValidUploadFilename(name: string): boolean {
  return /^[0-9]+-[a-f0-9]{24}\.(png|jpg|webp|gif)$/.test(name);
}

/**
 * Normalizes an Excel formula string for practice challenge grading.
 * Strips spaces, dollar signs (when comparing flexible answers), and uppercases.
 */
export function normalizeFormula(input: string): string {
  return input
    .trim()
    .replace(/\s+/g, "")
    .replace(/\$/g, "")
    .replace(/;(?=(?:[^"]*"[^"]*")*[^"]*$)/g, ",")
    .toUpperCase();
}

export function gradeFormulaAnswer(
  submitted: string,
  correctAnswer: string,
  acceptedAnswers: string[] = []
): boolean {
  const normSub = normalizeFormula(submitted);
  if (!normSub) return false;
  const candidates = [correctAnswer, ...acceptedAnswers].map(normalizeFormula);
  if (candidates.includes(normSub)) return true;
  // Also accept missing leading '=' for beginners
  if (!normSub.startsWith("=")) {
    return candidates.includes(`=${normSub}`);
  }
  return false;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
