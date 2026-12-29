"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, Bookmark, Loader2, Search, Sparkles, X } from "lucide-react";
import { ContentDetailModal } from "@/components/ContentDetailModal";
import { useAppContext } from "@/components/ThemeProvider";
import type { AppType, OfficeContentItem, SearchResult } from "@/lib/types";

interface Props {
  placeholder?: string;
  initialApp?: AppType | "all";
  autoFocus?: boolean;
  compact?: boolean;
}

const APP_BADGE: Record<AppType, string> = {
  excel: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
  word: "bg-blue-500/15 text-blue-600 dark:text-blue-300",
  powerpoint: "bg-orange-500/15 text-orange-600 dark:text-orange-300",
};

const QUICK_PROMPTS = [
  "Find total salary",
  "Find employee salary using ID",
  "XLOOKUP",
  "Fix #VALUE! error",
  "Mail Merge",
  "Morph Transition",
];

export function GlobalSearch({
  placeholder = "Search any formula, function, tool, or problem...",
  initialApp = "all",
  autoFocus = false,
  compact = false,
}: Props) {
  const { bookmarkIds, toggleBookmark } = useAppContext();
  const [query, setQuery] = useState("");
  const [appFilter, setAppFilter] = useState<AppType | "all">(initialApp);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggest, setShowSuggest] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [selectedItem, setSelectedItem] = useState<OfficeContentItem | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setShowSuggest(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?suggest=1&q=${encodeURIComponent(query)}`);
        if (res.ok) {
          const d = await res.json();
          setSuggestions(d.suggestions ?? []);
        }
      } catch {
        // ignore transient errors
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [query]);

  const executeSearch = async (term: string, appOverride?: AppType | "all") => {
    const cleaned = term.trim();
    if (!cleaned) {
      setResult(null);
      return;
    }
    setQuery(cleaned);
    setShowSuggest(false);
    setLoading(true);
    try {
      const targetApp = appOverride ?? appFilter;
      const res = await fetch(
        `/api/search?q=${encodeURIComponent(cleaned)}&app=${encodeURIComponent(targetApp)}&limit=18`
      );
      if (res.ok) {
        const data = (await res.json()) as SearchResult;
        setResult(data);
      }
    } finally {
      setLoading(false);
    }
  };

  const openRelatedByTitle = async (title: string) => {
    const res = await fetch(`/api/content?q=${encodeURIComponent(title)}`);
    if (res.ok) {
      const d = await res.json();
      const exact = (d.items as OfficeContentItem[]).find(
        (i) => i.title.toLowerCase() === title.toLowerCase()
      );
      if (exact) setSelectedItem(exact);
    }
  };

  return (
    <div ref={wrapperRef} className="w-full relative">
      {/* Search Box */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void executeSearch(query);
        }}
        className={`relative flex items-center gap-2 rounded-2xl og-card border-2 border-[var(--border-strong)] shadow-xl shadow-indigo-950/10 ${
          compact ? "px-3 py-2" : "px-4 py-2.5 sm:py-3"
        } focus-within:ring-4 focus-within:ring-indigo-500/20 transition-all`}
      >
        <Search className="h-5 w-5 text-indigo-500 shrink-0" />
        <input
          type="text"
          value={query}
          autoFocus={autoFocus}
          onFocus={() => setShowSuggest(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setShowSuggest(true);
          }}
          placeholder={placeholder}
          className={`w-full bg-transparent outline-none text-[var(--text-primary)] placeholder:text-[var(--text-muted)] ${
            compact ? "text-sm" : "text-sm sm:text-base"
          }`}
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setResult(null);
            }}
            className="p-1 rounded-lg hover:bg-slate-500/15 text-[var(--text-muted)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
        <button
          type="submit"
          className="og-gradient-btn px-4 sm:px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold shrink-0 flex items-center gap-1.5 shadow-md cursor-pointer"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Search"}
          {!loading && <ArrowRight className="h-3.5 w-3.5 hidden sm:block" />}
        </button>
      </form>

      {/* Autocomplete Suggestions Dropdown */}
      {showSuggest && suggestions.length > 0 && (
        <div className="absolute left-0 right-0 mt-2 rounded-2xl og-card shadow-2xl border border-[var(--border-strong)] p-2 z-30">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] px-3 py-1">
            {query ? "Suggestions" : "Try searching"}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => void executeSearch(s)}
                className="flex items-center gap-2 text-left px-3 py-2 rounded-xl text-sm hover:bg-indigo-500/10 transition-colors cursor-pointer"
              >
                <Search className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                <span className="truncate">{s}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Quick Prompts & App Filter Chips */}
      {!compact && (
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          {(["all", "excel", "word", "powerpoint"] as const).map((app) => (
            <button
              key={app}
              type="button"
              onClick={() => {
                setAppFilter(app);
                if (query.trim()) void executeSearch(query, app);
              }}
              className={`px-3 py-1 rounded-full text-xs font-medium capitalize transition-colors cursor-pointer border ${
                appFilter === app
                  ? "bg-indigo-600 text-white border-indigo-500"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-indigo-500/40"
              }`}
            >
              {app === "all" ? "All Apps" : app}
            </button>
          ))}
          <span className="text-[var(--text-muted)] text-xs hidden sm:inline">|</span>
          {QUICK_PROMPTS.slice(0, 4).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => void executeSearch(p)}
              className="px-2.5 py-1 rounded-full text-xs bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/20 cursor-pointer"
            >
              “{p}”
            </button>
          ))}
        </div>
      )}

      {/* Search Results */}
      {result && (
        <div className="mt-6 rounded-2xl og-card p-4 sm:p-6 shadow-xl border border-[var(--border-strong)] text-left">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-[var(--border-subtle)]">
            <div>
              <h3 className="font-bold text-base">
                {result.total} result{result.total === 1 ? "" : "s"} for “{result.query}”
              </h3>
              {result.intent_hint && (
                <p className="text-xs text-indigo-600 dark:text-indigo-300 mt-1 flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  {result.intent_hint}
                </p>
              )}
            </div>
            <button
              onClick={() => setResult(null)}
              className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] cursor-pointer"
            >
              Clear results
            </button>
          </div>

          {result.total === 0 ? (
            <p className="text-sm text-[var(--text-muted)] py-6 text-center">
              No direct match found. Try natural keywords like “total salary”, “lookup ID”, “resume”, or ask our{" "}
              <a href="/tutor" className="text-indigo-500 underline">AI Personal Tutor</a>!
            </p>
          ) : (
            <div className="space-y-5">
              {result.content.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {result.content.map((item) => {
                    const isSaved = bookmarkIds.has(`content:${item.content_id}`);
                    return (
                      <div
                        key={item.content_id}
                        onClick={() => setSelectedItem(item)}
                        className="rounded-xl p-4 border border-[var(--border-subtle)] bg-[var(--bg-app)]/60 hover:border-indigo-500/50 transition-all cursor-pointer flex flex-col justify-between group"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2 mb-1.5">
                            <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${APP_BADGE[item.application_type]}`}>
                              {item.application_type}
                            </span>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                void toggleBookmark("content", item.content_id);
                              }}
                              className="text-[var(--text-muted)] hover:text-indigo-500 cursor-pointer"
                            >
                              <Bookmark className={`h-4 w-4 ${isSaved ? "fill-indigo-500 text-indigo-500" : ""}`} />
                            </button>
                          </div>
                          <h4 className="font-bold text-sm group-hover:text-indigo-500 transition-colors">
                            {item.title}
                          </h4>
                          <p className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2">
                            {item.description}
                          </p>
                          {item.syntax && (
                            <div className="mt-2 og-mono text-[11px] px-2 py-1 rounded bg-slate-950/90 text-indigo-200 truncate">
                              {item.syntax}
                            </div>
                          )}
                          {item.example && (
                            <div className="mt-1.5 text-[11px] text-emerald-600 dark:text-emerald-300 truncate">
                              <strong>Ex:</strong> <span className="og-mono">{item.example}</span>
                            </div>
                          )}
                        </div>
                        <div className="mt-3 pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                          <span className="capitalize">{item.difficulty}</span>
                          <span className="truncate max-w-[140px]">{item.match_reason}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {result.tutorials.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                    Matching Tutorials
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {result.tutorials.map((t) => (
                      <div key={t.tutorial_id} className="rounded-xl p-3.5 border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60">
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${APP_BADGE[t.application_type]}`}>
                            {t.application_type}
                          </span>
                          <span className="text-[11px] text-[var(--text-muted)] capitalize">{t.difficulty} • {t.estimated_minutes} min</span>
                        </div>
                        <div className="font-semibold text-sm">{t.title}</div>
                        <div className="text-xs text-[var(--text-secondary)] mt-0.5">{t.summary}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {result.faqs.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                    Related FAQs
                  </h4>
                  <div className="space-y-2">
                    {result.faqs.map((f) => (
                      <div key={f.faq_id} className="rounded-xl p-3 border border-[var(--border-subtle)]">
                        <div className="text-sm font-semibold">{f.question}</div>
                        <div className="text-xs text-[var(--text-secondary)] mt-1">{f.answer}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <ContentDetailModal
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
        onSelectRelated={openRelatedByTitle}
      />
    </div>
  );
}
