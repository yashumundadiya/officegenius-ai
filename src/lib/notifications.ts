/**
 * Server-side developer notification utility for auth events (login & registration).
 * Supports Resend HTTP API (zero extra dependencies) and an optional webhook fallback
 * (Slack, Discord, Zapier, Make, n8n, etc.).
 *
 * Required env vars for email delivery:
 *   RESEND_API_KEY=re_xxxxxxxxx
 *   ADMIN_NOTIFY_EMAIL=developer@example.com
 * Optional env vars:
 *   NOTIFY_FROM_EMAIL="OfficeGenius AI <onboarding@resend.dev>"
 *   NOTIFICATION_WEBHOOK_URL=https://...
 */

export type AuthEventType = "login" | "register";

export interface AuthEventNotification {
  event: AuthEventType;
  userId: string;
  name: string;
  email: string;
  role: string;
  ip: string;
  userAgent: string;
  country?: string | null;
  city?: string | null;
  appUrl?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatTimestamps(now: Date): { utc: string; ist: string } {
  const utc = now.toISOString();
  let ist = utc;
  try {
    ist = new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
      timeStyle: "medium",
      timeZone: "Asia/Kolkata",
    }).format(now);
  } catch {
    // Fallback to UTC string if Intl timezone data is unavailable
  }
  return { utc, ist };
}

export function extractRequestMeta(req: Request): {
  ip: string;
  userAgent: string;
  country: string | null;
  city: string | null;
} {
  const forwarded = req.headers.get("x-forwarded-for");
  const ip = forwarded ? forwarded.split(",")[0].trim() : (req.headers.get("x-real-ip") ?? "unknown");
  const userAgent = (req.headers.get("user-agent") ?? "unknown").slice(0, 240);
  const country = req.headers.get("x-vercel-ip-country");
  const rawCity = req.headers.get("x-vercel-ip-city");
  let city: string | null = null;
  if (rawCity) {
    try {
      city = decodeURIComponent(rawCity);
    } catch {
      city = rawCity;
    }
  }
  return { ip, userAgent, country, city };
}

export function isEmailNotificationConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim() && process.env.ADMIN_NOTIFY_EMAIL?.trim());
}

export async function notifyDeveloperAuthEvent(
  payload: AuthEventNotification
): Promise<{ sentEmail: boolean; sentWebhook: boolean; skippedReason?: string }> {
  const now = new Date();
  const { utc, ist } = formatTimestamps(now);
  const isRegister = payload.event === "register";
  const label = isRegister ? "New Account Registered" : "User Signed In";
  const location = [payload.city, payload.country].filter(Boolean).join(", ") || "Unknown";
  const appUrl = payload.appUrl || process.env.NEXT_PUBLIC_APP_URL || "https://officegenius-ai.vercel.app";

  const resendKey = process.env.RESEND_API_KEY?.trim();
  const toEmail = process.env.ADMIN_NOTIFY_EMAIL?.trim();
  const fromEmail = process.env.NOTIFY_FROM_EMAIL?.trim() || "OfficeGenius AI <onboarding@resend.dev>";
  const webhookUrl = process.env.NOTIFICATION_WEBHOOK_URL?.trim();

  let sentEmail = false;
  let sentWebhook = false;

  if (resendKey && toEmail) {
    const subject = `[OfficeGenius AI] ${label}: ${payload.email}`;
    const html = `
      <div style="font-family:Inter,Segoe UI,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#0a1026;color:#f1f5f9;border-radius:14px;border:1px solid #312e81;">
        <div style="font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#a78bfa;font-weight:700;margin-bottom:6px;">
          OfficeGenius AI &bull; Security &amp; Activity Alert
        </div>
        <h2 style="margin:0 0 16px;font-size:20px;color:#ffffff;">
          ${isRegister ? "🎉" : "🔐"} ${escapeHtml(label)}
        </h2>
        <table style="width:100%;border-collapse:collapse;font-size:14px;background:#111936;border-radius:10px;overflow:hidden;">
          <tr><td style="padding:10px 14px;color:#94a3b8;border-bottom:1px solid #1e293b;width:130px;">Name</td><td style="padding:10px 14px;color:#f8fafc;border-bottom:1px solid #1e293b;font-weight:600;">${escapeHtml(payload.name)}</td></tr>
          <tr><td style="padding:10px 14px;color:#94a3b8;border-bottom:1px solid #1e293b;">Email</td><td style="padding:10px 14px;color:#93c5fd;border-bottom:1px solid #1e293b;">${escapeHtml(payload.email)}</td></tr>
          <tr><td style="padding:10px 14px;color:#94a3b8;border-bottom:1px solid #1e293b;">Role</td><td style="padding:10px 14px;color:#f8fafc;border-bottom:1px solid #1e293b;">${escapeHtml(payload.role)}</td></tr>
          <tr><td style="padding:10px 14px;color:#94a3b8;border-bottom:1px solid #1e293b;">Time (IST)</td><td style="padding:10px 14px;color:#f8fafc;border-bottom:1px solid #1e293b;">${escapeHtml(ist)}</td></tr>
          <tr><td style="padding:10px 14px;color:#94a3b8;border-bottom:1px solid #1e293b;">Time (UTC)</td><td style="padding:10px 14px;color:#cbd5e1;border-bottom:1px solid #1e293b;font-family:monospace;font-size:12px;">${escapeHtml(utc)}</td></tr>
          <tr><td style="padding:10px 14px;color:#94a3b8;border-bottom:1px solid #1e293b;">Location</td><td style="padding:10px 14px;color:#f8fafc;border-bottom:1px solid #1e293b;">${escapeHtml(location)}</td></tr>
          <tr><td style="padding:10px 14px;color:#94a3b8;border-bottom:1px solid #1e293b;">IP Address</td><td style="padding:10px 14px;color:#cbd5e1;border-bottom:1px solid #1e293b;font-family:monospace;font-size:12px;">${escapeHtml(payload.ip)}</td></tr>
          <tr><td style="padding:10px 14px;color:#94a3b8;">Device / Browser</td><td style="padding:10px 14px;color:#cbd5e1;font-size:12px;">${escapeHtml(payload.userAgent)}</td></tr>
        </table>
        <p style="margin:16px 0 0;font-size:12px;color:#94a3b8;">
          Sent automatically from <a href="${escapeHtml(appUrl)}" style="color:#a78bfa;text-decoration:none;">${escapeHtml(appUrl)}</a>.
          No passwords or session tokens are ever included in this email.
        </p>
      </div>
    `;
    const text = [
      `OfficeGenius AI — ${label}`,
      `Name: ${payload.name}`,
      `Email: ${payload.email}`,
      `Role: ${payload.role}`,
      `Time (IST): ${ist}`,
      `Time (UTC): ${utc}`,
      `Location: ${location}`,
      `IP: ${payload.ip}`,
      `Device: ${payload.userAgent}`,
    ].join("\n");

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [toEmail],
          subject,
          html,
          text,
        }),
      });
      clearTimeout(timeout);
      if (res.ok) {
        sentEmail = true;
      } else {
        const errBody = await res.text().catch(() => "");
        console.error(`[auth-notify] Resend returned ${res.status}:`, errBody.slice(0, 300));
      }
    } catch (err) {
      console.error("[auth-notify] Failed sending Resend email:", err);
    }
  }

  if (webhookUrl) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(webhookUrl, {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: `OfficeGenius AI — ${label}: ${payload.name} (${payload.email}) from ${location} at ${ist} IST`,
          event: payload.event,
          user: {
            id: payload.userId,
            name: payload.name,
            email: payload.email,
            role: payload.role,
          },
          location,
          ip: payload.ip,
          userAgent: payload.userAgent,
          timestampUtc: utc,
          timestampIst: ist,
        }),
      });
      clearTimeout(timeout);
      sentWebhook = res.ok;
    } catch (err) {
      console.error("[auth-notify] Failed posting webhook:", err);
    }
  }

  if (!resendKey && !webhookUrl) {
    console.info(
      `[auth-notify] ${label} for ${payload.email} (set RESEND_API_KEY and ADMIN_NOTIFY_EMAIL to enable email alerts).`
    );
    return { sentEmail: false, sentWebhook: false, skippedReason: "not_configured" };
  }

  return { sentEmail, sentWebhook };
}
