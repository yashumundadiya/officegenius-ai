"use client";

import React, { useEffect, useRef, useState } from "react";
import { Bookmark, Bot, CheckCircle2, Loader2, Send, Sparkles, User } from "lucide-react";
import { MarkdownText } from "@/components/MarkdownText";
import { useAppContext } from "@/components/ThemeProvider";
import type { AppType, UserQuestionItem } from "@/lib/types";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  questionId?: string;
  interactionId?: string | null;
  saved?: boolean;
}

const STARTER_PROMPTS = [
  "How do I calculate percentages in Excel?",
  "Explain VLOOKUP vs XLOOKUP with a sample table.",
  "How can I create an automatic salary sheet in Excel?",
  "How do I create a professional ATS resume in Word?",
  "How can I make an animated presentation using Morph?",
  "Excel mein SUMIF aur SUMIFS ka antar examples ke saath samjhao.",
];

export default function AiTutorPage() {
  const { aiConfigured, showToast } = useAppContext();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [language, setLanguage] = useState<"en" | "hi">("en");
  const [appContext, setAppContext] = useState<AppType | "general">("general");
  const [loading, setLoading] = useState(false);
  const [lastInteractionId, setLastInteractionId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/ai/tutor")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.history && Array.isArray(d.history)) {
          const hist = (d.history as UserQuestionItem[]).slice(0, 6).reverse();
          const hydrated: ChatMessage[] = [];
          for (const h of hist) {
            hydrated.push({ id: `u-${h.question_id}`, role: "user", content: h.question });
            hydrated.push({
              id: `a-${h.question_id}`,
              role: "assistant",
              content: h.ai_response,
              questionId: h.question_id,
              interactionId: h.interaction_id,
              saved: h.is_saved,
            });
          }
          setMessages(hydrated);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;
    setInput("");
    setMessages((prev) => [...prev, { id: `tmp-${Date.now()}`, role: "user", content: text }]);
    setLoading(true);

    try {
      const res = await fetch("/api/ai/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          language,
          appContext,
          previousInteractionId: lastInteractionId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          { id: `err-${Date.now()}`, role: "assistant", content: `⚠️ ${data.error || "Could not process message."}` },
        ]);
        return;
      }
      const item = data.item as UserQuestionItem;
      if (item.interaction_id) setLastInteractionId(item.interaction_id);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${item.question_id}`,
          role: "assistant",
          content: item.ai_response,
          questionId: item.question_id,
          interactionId: item.interaction_id,
          saved: item.is_saved,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const toggleSave = async (msg: ChatMessage) => {
    if (!msg.questionId) return;
    const next = !msg.saved;
    const res = await fetch("/api/library", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "save_question", questionId: msg.questionId, saved: next }),
    });
    if (res.ok) {
      setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, saved: next } : m)));
      showToast(next ? "Saved to Library!" : "Removed from Library");
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="rounded-3xl bg-gradient-to-br from-[#0a1833] via-[#132a5c] to-[#271b5c] text-white p-6 shadow-xl border border-blue-400/20 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold px-3 py-1 rounded-full bg-white/10">
            <Bot className="h-3.5 w-3.5 text-blue-300" /> Conversational Office Mentor • English & हिंदी
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">AI Personal Office Tutor</h1>
          <p className="text-xs sm:text-sm text-blue-100/85">
            Ask anything in simple English or Hindi—get step-by-step explanations, formulas, sample datasets, and alternatives.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={appContext}
            onChange={(e) => setAppContext(e.target.value as AppType | "general")}
            className="rounded-xl bg-slate-900/70 border border-white/20 px-3 py-2 text-xs text-white outline-none"
          >
            <option value="general">All Office Apps</option>
            <option value="excel">Focus: Excel</option>
            <option value="word">Focus: Word</option>
            <option value="powerpoint">Focus: PowerPoint</option>
          </select>

          <div className="flex rounded-xl bg-slate-900/70 p-0.5 border border-white/20">
            <button
              onClick={() => setLanguage("en")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${language === "en" ? "bg-indigo-600 text-white" : "text-white/75"}`}
            >
              EN
            </button>
            <button
              onClick={() => setLanguage("hi")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${language === "hi" ? "bg-indigo-600 text-white" : "text-white/75"}`}
            >
              हिंदी
            </button>
          </div>
        </div>
      </div>

      {/* Chat Container */}
      <div className="rounded-2xl og-card border border-[var(--border-subtle)] flex flex-col min-h-[480px] max-h-[68vh]">
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {messages.length === 0 && (
            <div className="py-6 text-center space-y-5">
              <Sparkles className="h-10 w-10 text-indigo-500 mx-auto" />
              <div>
                <h2 className="font-bold text-lg">What would you like to learn today?</h2>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  {aiConfigured
                    ? "Live Gemini AI Tutor connected — ready for English or Hindi!"
                    : "Note: GEMINI_API_KEY is not yet set in .env.local — responses will show verified matches from the OfficeGenius AI database."}
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-2xl mx-auto text-left">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    onClick={() => void sendMessage(prompt)}
                    className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 hover:border-indigo-500/50 text-xs font-medium transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div key={msg.id} className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
              {msg.role === "assistant" && (
                <div className="h-8 w-8 rounded-xl og-gradient-btn flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="h-4 w-4 text-white" />
                </div>
              )}
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                  msg.role === "user"
                    ? "bg-indigo-600 text-white text-sm"
                    : "bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
                }`}
              >
                {msg.role === "user" ? (
                  <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                ) : (
                  <div>
                    <MarkdownText content={msg.content} />
                    {msg.questionId && (
                      <div className="mt-2 pt-2 border-t border-[var(--border-subtle)] flex justify-end">
                        <button
                          onClick={() => void toggleSave(msg)}
                          className="text-[11px] font-semibold flex items-center gap-1 text-[var(--text-muted)] hover:text-indigo-500 cursor-pointer"
                        >
                          <Bookmark className={`h-3.5 w-3.5 ${msg.saved ? "fill-indigo-500 text-indigo-500" : ""}`} />
                          {msg.saved ? "Saved in Library" : "Save answer"}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
              {msg.role === "user" && (
                <div className="h-8 w-8 rounded-xl bg-slate-700 text-white flex items-center justify-center shrink-0 mt-0.5">
                  <User className="h-4 w-4" />
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex gap-3 items-center text-xs text-[var(--text-muted)]">
              <div className="h-8 w-8 rounded-xl og-gradient-btn flex items-center justify-center">
                <Loader2 className="h-4 w-4 animate-spin text-white" />
              </div>
              <span>Thinking and preparing examples...</span>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage();
          }}
          className="p-3 sm:p-4 border-t border-[var(--border-subtle)] flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              language === "hi"
                ? "Apna sawal Hindi ya English mein puchhein..."
                : "Ask about formulas, resumes, salary sheets, slides, or errors..."
            }
            className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] px-4 py-2.5 text-sm outline-none focus:border-indigo-500"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="og-gradient-btn px-5 py-2.5 rounded-xl font-semibold text-sm flex items-center gap-2 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <Send className="h-4 w-4" /> <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)] px-1">
        <span className="flex items-center gap-1.5">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Conversations stay saved privately in your Library history.
        </span>
        {lastInteractionId && (
          <button
            onClick={() => {
              setLastInteractionId(null);
              showToast("Started a fresh conversation thread.");
            }}
            className="text-indigo-500 hover:underline cursor-pointer"
          >
            Start fresh topic
          </button>
        )}
      </div>
    </div>
  );
}
