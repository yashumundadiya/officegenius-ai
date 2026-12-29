"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Bookmark,
  Camera,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Send,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import { MarkdownText } from "@/components/MarkdownText";
import { useAppContext } from "@/components/ThemeProvider";
import type { UserQuestionItem } from "@/lib/types";

export default function PhotoSolverPage() {
  const { aiConfigured, showToast } = useAppContext();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [question, setQuestion] = useState("");
  const [language, setLanguage] = useState<"en" | "hi">("en");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeResult, setActiveResult] = useState<UserQuestionItem | null>(null);
  const [history, setHistory] = useState<UserQuestionItem[]>([]);

  // Follow-up state
  const [followUp, setFollowUp] = useState("");
  const [followUpLoading, setFollowUpLoading] = useState(false);
  const [followUpReplies, setFollowUpReplies] = useState<{ q: string; a: string }[]>([]);

  useEffect(() => {
    fetch("/api/ai/solve-image")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.history) setHistory(d.history);
      })
      .catch(() => {});
  }, []);

  const pickFile = (selected: File | null) => {
    if (!selected) return;
    setError(null);
    if (!selected.type.startsWith("image/")) {
      setError("Please select a PNG, JPG, WebP, or GIF image file.");
      return;
    }
    if (selected.size > 8 * 1024 * 1024) {
      setError("Image size must be 8 MB or smaller.");
      return;
    }
    setFile(selected);
    const url = URL.createObjectURL(selected);
    setPreviewUrl(url);
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError("Please upload a screenshot or photo first.");
      return;
    }
    setSubmitting(true);
    setError(null);
    setFollowUpReplies([]);

    try {
      const fd = new FormData();
      fd.append("image", file);
      fd.append("question", question);
      fd.append("language", language);

      const res = await fetch("/api/ai/solve-image", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Analysis failed.");
        return;
      }
      setActiveResult(data.item);
      setHistory((prev) => [data.item, ...prev.filter((h) => h.question_id !== data.item.question_id)]);
      showToast(data.aiConfigured ? "Screenshot analyzed by Gemini AI!" : "Screenshot uploaded — add GEMINI_API_KEY for live OCR.");
    } catch {
      setError("Network error while uploading. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!followUp.trim() || !activeResult) return;
    setFollowUpLoading(true);
    const qText = followUp.trim();
    try {
      const contextMsg = `Follow-up about my uploaded Office screenshot issue (${activeResult.structured_response?.problem ?? activeResult.question}): ${qText}`;
      const res = await fetch("/api/ai/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: contextMsg,
          language,
          appContext: activeResult.application_type,
          previousInteractionId: activeResult.interaction_id,
        }),
      });
      const data = await res.json();
      if (res.ok && data.item) {
        setFollowUpReplies((prev) => [...prev, { q: qText, a: data.item.ai_response }]);
        setFollowUp("");
      } else {
        showToast(data.error || "Could not send follow-up.");
      }
    } finally {
      setFollowUpLoading(false);
    }
  };

  const saveSolution = async (item: UserQuestionItem) => {
    const nextSaved = !item.is_saved;
    const res = await fetch("/api/library", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "save_question", questionId: item.question_id, saved: nextSaved }),
    });
    if (res.ok) {
      setActiveResult((prev) => (prev && prev.question_id === item.question_id ? { ...prev, is_saved: nextSaved } : prev));
      setHistory((prev) => prev.map((h) => (h.question_id === item.question_id ? { ...h, is_saved: nextSaved } : h)));
      showToast(nextSaved ? "Solution saved to Library!" : "Removed from saved solutions.");
    }
  };

  const structured = activeResult?.structured_response;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="rounded-3xl bg-gradient-to-br from-[#0d1633] via-[#1c1648] to-[#341068] text-white p-6 sm:p-8 shadow-xl border border-indigo-400/20">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold px-3 py-1 rounded-full bg-white/10">
              <Camera className="h-3.5 w-3.5 text-purple-300" /> AI-Powered OCR & Vision Diagnosis
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">Photo Problem Solver</h1>
            <p className="text-sm text-indigo-100/85 leading-relaxed">
              Upload screenshots or photos of Excel errors (#VALUE!, #N/A, #REF!, #SPILL!), Word formatting bugs, or PowerPoint dialogs. Get a complete 7-part diagnosis & step-by-step fix.
            </p>
          </div>
          <div className="text-xs px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 shrink-0">
            {aiConfigured ? (
              <span className="flex items-center gap-1.5 text-emerald-300 font-semibold">
                <CheckCircle2 className="h-4 w-4" /> Gemini Vision Live
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-amber-300 font-semibold">
                <AlertCircle className="h-4 w-4" /> Set GEMINI_API_KEY in .env.local
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Upload Form */}
        <form onSubmit={handleAnalyze} className="lg:col-span-5 rounded-2xl og-card p-5 sm:p-6 space-y-4 h-fit">
          <h2 className="font-bold text-base flex items-center gap-2">
            <Upload className="h-4 w-4 text-indigo-500" /> 1. Upload Screenshot or Photo
          </h2>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              pickFile(e.dataTransfer.files?.[0] ?? null);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all ${
              dragActive
                ? "border-indigo-500 bg-indigo-500/10"
                : "border-[var(--border-subtle)] hover:border-indigo-500/50 bg-[var(--bg-app)]/50"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
            />
            {previewUrl ? (
              <div className="space-y-2">
                <img src={previewUrl} alt="Uploaded preview" className="max-h-56 mx-auto rounded-xl object-contain border border-[var(--border-subtle)]" />
                <div className="text-xs text-[var(--text-muted)]">{file?.name} — click to replace</div>
              </div>
            ) : (
              <div className="space-y-2 py-4">
                <ImagePlus className="h-10 w-10 text-indigo-500 mx-auto" />
                <div className="font-semibold text-sm">Drop image here or click to browse</div>
                <div className="text-xs text-[var(--text-muted)]">PNG, JPG, WebP, or GIF • Max 8 MB</div>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">
              2. Optional Question / Context
            </label>
            <textarea
              rows={3}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="e.g., Why is cell D5 showing #VALUE! when multiplying price × qty?"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 resize-none"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">Explanation Language:</span>
            <div className="flex gap-1.5">
              {(["en", "hi"] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLanguage(lang)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer border ${
                    language === lang
                      ? "bg-indigo-600 text-white border-indigo-500"
                      : "border-[var(--border-subtle)] text-[var(--text-secondary)]"
                  }`}
                >
                  {lang === "en" ? "English" : "हिंदी / Hinglish"}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="rounded-xl p-3 bg-red-500/10 border border-red-500/30 text-red-500 text-xs flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" /> {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !file}
            className="w-full og-gradient-btn py-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer shadow-lg"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Analyzing screenshot with AI...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" /> Analyze & Solve Problem
              </>
            )}
          </button>

          <p className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
            Validated via magic bytes & stored securely on the server. API keys are never exposed.
          </p>
        </form>

        {/* Result Panel */}
        <div className="lg:col-span-7 space-y-5">
          {!activeResult ? (
            <div className="rounded-2xl og-card p-8 sm:p-10 text-center space-y-4">
              <Camera className="h-12 w-12 text-indigo-400/60 mx-auto" />
              <h3 className="font-bold text-lg">Ready to diagnose your Office issue</h3>
              <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
                Upload a screenshot on the left and receive:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-left max-w-lg mx-auto">
                {[
                  "1. Exact problem identification",
                  "2. Why the error occurred",
                  "3. Recommended solution",
                  "4. Step-by-step fix instructions",
                  "5. Correct formula or method",
                  "6. Practical example & prevention",
                ].map((item) => (
                  <div key={item} className="p-2.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                    {item}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl og-card p-5 sm:p-6 space-y-4 border border-indigo-500/30">
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
                <div>
                  <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-purple-500/15 text-purple-600 dark:text-purple-300">
                    {activeResult.application_type} Diagnosis
                  </span>
                  <h2 className="text-lg font-bold mt-1.5">{structured?.problem || activeResult.question}</h2>
                </div>
                <button
                  onClick={() => void saveSolution(activeResult)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border cursor-pointer shrink-0 ${
                    activeResult.is_saved
                      ? "bg-indigo-600 text-white border-indigo-500"
                      : "border-[var(--border-subtle)] hover:bg-slate-500/10"
                  }`}
                >
                  <Bookmark className={`h-3.5 w-3.5 ${activeResult.is_saved ? "fill-current" : ""}`} />
                  {activeResult.is_saved ? "Saved" : "Save"}
                </button>
              </div>

              {activeResult.image_url && (
                <img
                  src={activeResult.image_url}
                  alt="Analyzed Office screenshot"
                  className="max-h-60 rounded-xl border border-[var(--border-subtle)] object-contain bg-slate-950/30"
                />
              )}

              {structured ? (
                <div className="space-y-3.5 text-sm">
                  <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25">
                    <div className="text-xs font-bold uppercase text-rose-500">Why it occurred</div>
                    <p className="text-[var(--text-secondary)] mt-1">{structured.reason}</p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25">
                    <div className="text-xs font-bold uppercase text-emerald-600 dark:text-emerald-300">Solution Summary</div>
                    <p className="text-[var(--text-primary)] font-medium mt-1">{structured.solution_summary}</p>
                  </div>

                  <div>
                    <div className="text-xs font-bold uppercase text-indigo-500 mb-2">Step-by-Step Instructions</div>
                    <ol className="space-y-1.5">
                      {structured.steps.map((s, i) => (
                        <li key={i} className="flex gap-2.5 text-[var(--text-secondary)]">
                          <span className="h-5 w-5 rounded-full bg-indigo-500/15 text-indigo-500 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                            {i + 1}
                          </span>
                          <span>{s}</span>
                        </li>
                      ))}
                    </ol>
                  </div>

                  {structured.formula_or_method && (
                    <div className="p-3.5 rounded-xl bg-slate-950 text-indigo-200 border border-indigo-500/30">
                      <div className="text-[11px] font-bold uppercase text-indigo-300 mb-1">Correct Formula / Method</div>
                      <code className="og-mono text-sm break-all">{structured.formula_or_method}</code>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                      <div className="text-xs font-bold uppercase text-blue-500">Practical Example</div>
                      <p className="text-xs text-[var(--text-secondary)] mt-1">{structured.practical_example}</p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                      <div className="text-xs font-bold uppercase text-amber-500">How to Avoid Next Time</div>
                      <p className="text-xs text-[var(--text-secondary)] mt-1">{structured.prevention}</p>
                    </div>
                  </div>
                </div>
              ) : (
                <MarkdownText content={activeResult.ai_response} />
              )}

              {/* Follow-up Q&A */}
              <div className="pt-4 border-t border-[var(--border-subtle)] space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Ask a follow-up question
                </div>
                {followUpReplies.map((f, idx) => (
                  <div key={idx} className="space-y-2">
                    <div className="ml-8 p-2.5 rounded-xl bg-indigo-600 text-white text-xs">{f.q}</div>
                    <div className="mr-8 p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                      <MarkdownText content={f.a} />
                    </div>
                  </div>
                ))}
                <form onSubmit={handleFollowUp} className="flex gap-2">
                  <input
                    type="text"
                    value={followUp}
                    onChange={(e) => setFollowUp(e.target.value)}
                    placeholder="e.g., How can I apply this fix to 500 rows at once?"
                    className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                  <button
                    type="submit"
                    disabled={followUpLoading || !followUp.trim()}
                    className="og-gradient-btn px-4 py-2 rounded-xl text-sm font-semibold disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                  >
                    {followUpLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* Recent Uploaded History */}
          {history.length > 0 && (
            <div className="rounded-2xl og-card p-5 space-y-3">
              <h3 className="text-sm font-bold">Recent Screenshot Analyses</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {history.slice(0, 6).map((item) => (
                  <button
                    key={item.question_id}
                    onClick={() => {
                      setActiveResult(item);
                      setFollowUpReplies([]);
                    }}
                    className="text-left p-3 rounded-xl border border-[var(--border-subtle)] hover:border-indigo-500/45 flex items-center gap-3 cursor-pointer"
                  >
                    {item.image_url && (
                      <img src={item.image_url} alt="" className="h-11 w-11 rounded-lg object-cover shrink-0 bg-slate-900" />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{item.structured_response?.problem || item.question}</div>
                      <div className="text-[11px] text-[var(--text-muted)] capitalize">{item.application_type}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
