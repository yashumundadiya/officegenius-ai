"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, KeyRound, Loader2, Shield, Sparkles } from "lucide-react";
import { useAppContext } from "@/components/ThemeProvider";

export default function AuthPage() {
  const router = useRouter();
  const { setUser, showToast } = useAppContext();
  const [mode, setMode] = useState<"login" | "register" | "forgot" | "reset">("login");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [language, setLanguage] = useState<"en" | "hi">("en");
  const [resetToken, setResetToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      if (mode === "login") {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        const data = await res.json();
        if (!res.ok) return setError(data.error || "Sign in failed.");
        setUser(data.user);
        showToast(`Welcome back, ${data.user.name}!`);
        router.push("/");
      } else if (mode === "register") {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, email, password, preferred_language: language }),
        });
        const data = await res.json();
        if (!res.ok) return setError(data.error || "Registration failed.");
        setUser(data.user);
        showToast("Free account created! Welcome to OfficeGenius AI.");
        router.push("/");
      } else if (mode === "forgot") {
        const res = await fetch("/api/auth/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
        const data = await res.json();
        if (!res.ok) return setError(data.error || "Request failed.");
        setMessage(data.message);
        if (data.devResetToken) {
          setResetToken(data.devResetToken);
          setMode("reset");
          setMessage("Dev mode reset token generated and pre-filled below (valid 30 min). Configure SMTP/Supabase in production.");
        }
      } else if (mode === "reset") {
        const res = await fetch("/api/auth/reset-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: resetToken, newPassword: password }),
        });
        const data = await res.json();
        if (!res.ok) return setError(data.error || "Password reset failed.");
        setMessage(data.message);
        setMode("login");
        setPassword("");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-6 sm:py-10 space-y-6">
      <div className="text-center space-y-2">
        <div className="h-12 w-12 rounded-2xl og-gradient-btn flex items-center justify-center mx-auto shadow-lg">
          <Sparkles className="h-6 w-6 text-white" />
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight">
          {mode === "login"
            ? "Sign in to OfficeGenius AI"
            : mode === "register"
              ? "Create your free account"
              : mode === "forgot"
                ? "Recover your password"
                : "Set a new password"}
        </h1>
        <p className="text-xs text-[var(--text-muted)]">
          Guest access is always free — accounts sync bookmarks, AI history & progress across sessions.
        </p>
      </div>

      <div className="rounded-2xl og-card p-6 border border-[var(--border-strong)] shadow-xl space-y-4">
        {(mode === "login" || mode === "register") && (
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--bg-elevated)]">
            <button
              onClick={() => { setMode("login"); setError(null); setMessage(null); }}
              className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${mode === "login" ? "bg-[var(--bg-surface)] shadow text-[var(--text-primary)]" : "text-[var(--text-muted)]"}`}
            >
              Sign In
            </button>
            <button
              onClick={() => { setMode("register"); setError(null); setMessage(null); }}
              className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${mode === "register" ? "bg-[var(--bg-surface)] shadow text-[var(--text-primary)]" : "text-[var(--text-muted)]"}`}
            >
              Create Account
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === "register" && (
            <input
              required
              type="text"
              placeholder="Full Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
            />
          )}

          {mode !== "reset" && (
            <input
              required
              type="email"
              placeholder="Email Address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
            />
          )}

          {mode === "reset" && (
            <input
              required
              type="text"
              placeholder="Reset Token"
              value={resetToken}
              onChange={(e) => setResetToken(e.target.value)}
              className="w-full og-mono rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3.5 py-2.5 text-xs outline-none focus:border-indigo-500"
            />
          )}

          {mode !== "forgot" && (
            <input
              required
              type="password"
              minLength={mode === "login" ? 1 : 8}
              placeholder={mode === "reset" ? "New Password (min 8 characters)" : "Password (min 8 chars for signup)"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
            />
          )}

          {mode === "register" && (
            <div className="flex items-center justify-between text-xs pt-1">
              <span className="text-[var(--text-secondary)]">Preferred AI language:</span>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as "en" | "hi")}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 py-1 text-xs"
              >
                <option value="en">English</option>
                <option value="hi">Hindi / Hinglish</option>
              </select>
            </div>
          )}

          {error && <div className="text-xs p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500">{error}</div>}
          {message && (
            <div className="text-xs p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-300 flex gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{message}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full og-gradient-btn py-2.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === "login"
              ? "Sign In"
              : mode === "register"
                ? "Create Free Account"
                : mode === "forgot"
                  ? "Generate Recovery Token"
                  : "Reset Password"}
          </button>
        </form>

        <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs text-[var(--text-muted)]">
          {mode === "login" ? (
            <button onClick={() => setMode("forgot")} className="text-indigo-500 hover:underline flex items-center gap-1 cursor-pointer">
              <KeyRound className="h-3.5 w-3.5" /> Forgot password?
            </button>
          ) : (
            <button onClick={() => setMode("login")} className="text-indigo-500 hover:underline cursor-pointer">
              Back to Sign In
            </button>
          )}
          <Link href="/" className="hover:text-[var(--text-primary)]">Continue as Guest →</Link>
        </div>

        <div className="rounded-xl p-3 bg-[var(--bg-elevated)] text-[11px] text-[var(--text-muted)] flex gap-2">
          <Shield className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
          <span>
            Passwords are hashed with salted <strong>scrypt</strong> & sessions use signed HTTP-only cookies. To enable <strong>Google OAuth</strong> in production, configure Supabase Auth credentials in <code>.env.local</code> (documented in README).
          </span>
        </div>
      </div>
    </div>
  );
}
