"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Bookmark,
  Check,
  Copy,
  ExternalLink,
  FolderPlus,
  Keyboard,
  Lightbulb,
  MapPin,
  Sparkles,
  X,
} from "lucide-react";
import { useAppContext } from "@/components/ThemeProvider";
import type { OfficeContentItem } from "@/lib/types";

interface Props {
  item: OfficeContentItem | null;
  onClose: () => void;
  onSelectRelated?: (title: string) => void;
}

const APP_STYLES = {
  excel: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30",
  word: "bg-blue-500/15 text-blue-600 dark:text-blue-300 border-blue-500/30",
  powerpoint: "bg-orange-500/15 text-orange-600 dark:text-orange-300 border-orange-500/30",
};

const DIFF_STYLES = {
  beginner: "bg-sky-500/15 text-sky-600 dark:text-sky-300",
  intermediate: "bg-violet-500/15 text-violet-600 dark:text-violet-300",
  advanced: "bg-rose-500/15 text-rose-600 dark:text-rose-300",
};

export function ContentDetailModal({ item, onClose, onSelectRelated }: Props) {
  const { bookmarkIds, toggleBookmark, showToast } = useAppContext();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [collections, setCollections] = useState<{ collection_id: string; name: string }[]>([]);
  const [showCollections, setShowCollections] = useState(false);

  useEffect(() => {
    if (!item) return;
    // Log recently viewed
    void fetch(`/api/content/${encodeURIComponent(item.content_id)}`).catch(() => {});
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [item, onClose]);

  if (!item) return null;

  const isBookmarked = bookmarkIds.has(`content:${item.content_id}`);

  const copyText = (key: string, text: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedKey(key);
    showToast("Copied to clipboard!");
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const openCollectionPicker = async () => {
    setShowCollections((s) => !s);
    if (collections.length === 0) {
      const res = await fetch("/api/library");
      if (res.ok) {
        const d = await res.json();
        setCollections(d.collections ?? []);
      }
    }
  };

  const addToCollection = async (collectionId: string, name: string) => {
    const res = await fetch("/api/library", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add_to_collection",
        collectionId,
        itemType: "content",
        itemId: item.content_id,
      }),
    });
    if (res.ok) {
      showToast(`Added to "${name}"`);
      setShowCollections(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl og-card shadow-2xl border border-[var(--border-strong)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Header */}
        <div className="sticky top-0 z-10 og-glass px-5 py-4 border-b border-[var(--border-subtle)] flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border uppercase ${APP_STYLES[item.application_type]}`}>
                {item.application_type}
              </span>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-500/10 text-[var(--text-secondary)]">
                {item.category}
              </span>
              <span className={`text-[11px] font-medium px-2 py-0.5 rounded-md capitalize ${DIFF_STYLES[item.difficulty]}`}>
                {item.difficulty}
              </span>
              {item.is_recent && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-purple-500/15 text-purple-600 dark:text-purple-300 flex items-center gap-1">
                  <Sparkles className="h-3 w-3" /> New / Updated
                </span>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">{item.title}</h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => void toggleBookmark("content", item.content_id)}
              title={isBookmarked ? "Remove bookmark" : "Bookmark"}
              className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                isBookmarked
                  ? "bg-indigo-600 text-white border-indigo-500"
                  : "border-[var(--border-subtle)] hover:bg-slate-500/10"
              }`}
            >
              <Bookmark className={`h-4 w-4 ${isBookmarked ? "fill-current" : ""}`} />
            </button>
            <div className="relative">
              <button
                onClick={openCollectionPicker}
                title="Add to collection"
                className="p-2 rounded-lg border border-[var(--border-subtle)] hover:bg-slate-500/10 cursor-pointer"
              >
                <FolderPlus className="h-4 w-4" />
              </button>
              {showCollections && (
                <div className="absolute right-0 mt-1.5 w-52 rounded-xl og-card shadow-xl p-2 z-20">
                  <div className="text-[11px] font-semibold text-[var(--text-muted)] px-2 pb-1">
                    Save to collection
                  </div>
                  {collections.length === 0 ? (
                    <div className="text-xs px-2 py-2 text-[var(--text-muted)]">
                      No collections yet — create one in Library.
                    </div>
                  ) : (
                    collections.map((c) => (
                      <button
                        key={c.collection_id}
                        onClick={() => void addToCollection(c.collection_id, c.name)}
                        className="w-full text-left px-2 py-1.5 rounded-lg text-xs hover:bg-indigo-500/10 cursor-pointer"
                      >
                        {c.name}
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
            <button
              onClick={onClose}
              aria-label="Close modal"
              className="p-2 rounded-lg border border-[var(--border-subtle)] hover:bg-slate-500/10 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5">
          {/* 1. What is it? */}
          <section>
            <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-500 mb-1">1. What is it?</h3>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{item.what_is_it || item.description}</p>
          </section>

          {/* 2. Why is it used? */}
          <section>
            <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-500 mb-1">2. Why is it used?</h3>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{item.why_used || item.explanation}</p>
          </section>

          {/* Syntax Box */}
          {item.syntax && (
            <section className="rounded-xl bg-slate-950 text-indigo-100 p-4 border border-indigo-500/30">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-300">Syntax</span>
                <button
                  onClick={() => copyText("syntax", item.syntax!)}
                  className="text-xs flex items-center gap-1 px-2 py-1 rounded-md bg-white/10 hover:bg-white/20 cursor-pointer"
                >
                  {copiedKey === "syntax" ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedKey === "syntax" ? "Copied" : "Copy"}
                </button>
              </div>
              <code className="og-mono text-sm break-all">{item.syntax}</code>
            </section>
          )}

          {/* 3. Where to find it */}
          {item.where_to_find && (
            <section className="rounded-xl p-3.5 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex gap-3 items-start">
              <MapPin className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" />
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-300">
                  3. Where to find it
                </h3>
                <p className="text-sm text-[var(--text-secondary)] mt-0.5">{item.where_to_find}</p>
              </div>
            </section>
          )}

          {/* 4. Practical Example */}
          {item.example && (
            <section className="rounded-xl p-4 bg-emerald-500/10 border border-emerald-500/25">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                  <Lightbulb className="h-3.5 w-3.5" /> Practical Example
                </span>
                <button
                  onClick={() => copyText("example", item.example!)}
                  className="text-xs flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-700 dark:text-emerald-200 cursor-pointer"
                >
                  {copiedKey === "example" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  Copy
                </button>
              </div>
              <code className="og-mono text-sm font-semibold text-emerald-900 dark:text-emerald-100 break-all block">
                {item.example}
              </code>
              {item.example_result && (
                <p className="text-xs text-emerald-800 dark:text-emerald-200/90 mt-2">
                  <strong>Result:</strong> {item.example_result}
                </p>
              )}
            </section>
          )}

          {/* 5. Step-by-Step Instructions */}
          {item.steps.length > 0 && (
            <section>
              <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-500 mb-2">
                Step-by-Step Instructions
              </h3>
              <ol className="space-y-2">
                {item.steps.map((step, i) => (
                  <li key={i} className="flex gap-3 items-start text-sm text-[var(--text-secondary)]">
                    <span className="h-6 w-6 rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {/* 6. Common Mistakes */}
          {item.common_mistakes.length > 0 && (
            <section className="rounded-xl p-4 bg-amber-500/10 border border-amber-500/25">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 flex items-center gap-1.5 mb-2">
                <AlertTriangle className="h-3.5 w-3.5" /> Common Mistakes to Avoid
              </h3>
              <ul className="space-y-1.5 text-sm text-[var(--text-secondary)]">
                {item.common_mistakes.map((m, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-amber-500">•</span>
                    <span>{m}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* 7. Useful Shortcuts */}
          {item.shortcuts.length > 0 && (
            <section>
              <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-500 flex items-center gap-1.5 mb-2">
                <Keyboard className="h-3.5 w-3.5" /> Useful Shortcuts
              </h3>
              <div className="flex flex-wrap gap-2">
                {item.shortcuts.map((sc, i) => (
                  <span
                    key={i}
                    className="og-mono text-xs px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
                  >
                    {sc}
                  </span>
                ))}
              </div>
            </section>
          )}

          {/* Meta footer */}
          <div className="pt-4 border-t border-[var(--border-subtle)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
              <span>
                <strong>Supported versions:</strong> {item.supported_versions}
              </span>
              {item.source_url && (
                <a
                  href={item.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-indigo-500 hover:underline font-medium"
                >
                  Official Microsoft Docs <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            {item.related_items.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-[var(--text-muted)]">Related:</span>
                {item.related_items.map((rel) => (
                  <button
                    key={rel}
                    onClick={() => onSelectRelated?.(rel)}
                    className="text-xs px-2.5 py-1 rounded-full border border-indigo-500/30 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/20 cursor-pointer"
                  >
                    {rel}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
