"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Bookmark, Clock, FolderPlus, History, Plus, Sparkles, Trash2 } from "lucide-react";
import { ContentDetailModal } from "@/components/ContentDetailModal";
import { MarkdownText } from "@/components/MarkdownText";
import { useAppContext } from "@/components/ThemeProvider";
import type { OfficeContentItem, TutorialItem, UserQuestionItem } from "@/lib/types";

interface LibraryData {
  bookmarkedContent: OfficeContentItem[];
  bookmarkedTutorials: TutorialItem[];
  savedQuestions: UserQuestionItem[];
  collections: {
    collection_id: string;
    name: string;
    description: string | null;
    color: string;
    item_count: number;
  }[];
  recentlyViewed: {
    item_id: string;
    title: string;
    slug: string;
    application_type: string;
    category: string;
    viewed_at: string;
  }[];
  searchHistory: {
    search_id: string;
    search_query: string;
    application_filter: string;
    result_count: number;
    timestamp: string;
  }[];
}

export default function LibraryPage() {
  const { toggleBookmark, showToast } = useAppContext();
  const [data, setData] = useState<LibraryData | null>(null);
  const [newColName, setNewColName] = useState("");
  const [newColDesc, setNewColDesc] = useState("");
  const [selectedItem, setSelectedItem] = useState<OfficeContentItem | null>(null);

  const loadLibrary = useCallback(async () => {
    const res = await fetch("/api/library");
    if (res.ok) {
      setData(await res.json());
    }
  }, []);

  useEffect(() => {
    void loadLibrary();
  }, [loadLibrary]);

  const createCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColName.trim()) return;
    const res = await fetch("/api/library", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_collection",
        name: newColName.trim(),
        description: newColDesc.trim() || undefined,
      }),
    });
    if (res.ok) {
      setNewColName("");
      setNewColDesc("");
      showToast("Collection created!");
      void loadLibrary();
    }
  };

  const deleteCollection = async (id: string) => {
    const res = await fetch(`/api/library?type=collection&id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Collection deleted");
      void loadLibrary();
    }
  };

  const clearHistory = async (type: "search_history" | "recently_viewed") => {
    const res = await fetch(`/api/library?type=${type}`, { method: "DELETE" });
    if (res.ok) {
      showToast("History cleared");
      void loadLibrary();
    }
  };

  const openRecent = async (id: string) => {
    const res = await fetch(`/api/content/${encodeURIComponent(id)}`);
    if (res.ok) {
      const d = await res.json();
      if (d.item) setSelectedItem(d.item);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight flex items-center gap-2.5">
          <Bookmark className="h-7 w-7 text-indigo-500" /> Personal Library & Favorites
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Your saved formulas, tutorials, AI solutions, custom collections, recently viewed items, and search history. Works seamlessly for both guests and signed-in accounts.
        </p>
      </div>

      {/* Collections */}
      <section className="rounded-2xl og-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <FolderPlus className="h-5 w-5 text-purple-500" /> Personal Collections
          </h2>
        </div>

        <form onSubmit={createCollection} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={newColName}
            onChange={(e) => setNewColName(e.target.value)}
            placeholder="Collection name (e.g., Interview Prep, Monthly Payroll)"
            className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
          />
          <input
            type="text"
            value={newColDesc}
            onChange={(e) => setNewColDesc(e.target.value)}
            placeholder="Optional description"
            className="sm:w-64 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
          />
          <button
            type="submit"
            className="og-gradient-btn px-4 py-2 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Create
          </button>
        </form>

        {!data || data.collections.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            No collections yet. Create one above, then click the folder icon on any formula or feature card to organize it.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.collections.map((c) => (
              <div key={c.collection_id} className="rounded-xl p-4 border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 flex items-start justify-between gap-2">
                <div>
                  <div className="font-bold text-sm">{c.name}</div>
                  {c.description && <p className="text-xs text-[var(--text-secondary)] mt-0.5">{c.description}</p>}
                  <span className="inline-block mt-2 text-[11px] font-semibold px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-500">
                    {c.item_count} item{c.item_count === 1 ? "" : "s"}
                  </span>
                </div>
                <button
                  onClick={() => void deleteCollection(c.collection_id)}
                  className="p-1.5 text-[var(--text-muted)] hover:text-red-500 cursor-pointer"
                  aria-label="Delete collection"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bookmarked Formulas & Features */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold">Bookmarked Formulas & Features ({data?.bookmarkedContent.length ?? 0})</h2>
        {!data || data.bookmarkedContent.length === 0 ? (
          <div className="rounded-2xl og-card p-6 text-sm text-[var(--text-muted)]">
            Click the bookmark icon on any Excel formula, Word feature, or PowerPoint tool to save it here.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.bookmarkedContent.map((item) => (
              <div
                key={item.content_id}
                onClick={() => setSelectedItem(item)}
                className="rounded-2xl og-card p-4 border border-[var(--border-subtle)] hover:border-indigo-500/50 cursor-pointer"
              >
                <div className="flex justify-between items-start mb-1">
                  <span className="text-[10px] font-bold uppercase text-indigo-500">
                    {item.application_type} • {item.category}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      void toggleBookmark("content", item.content_id).then(() => loadLibrary());
                    }}
                    className="text-indigo-500 cursor-pointer"
                  >
                    <Bookmark className="h-4 w-4 fill-current" />
                  </button>
                </div>
                <div className="font-bold text-sm">{item.title}</div>
                <div className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2">{item.description}</div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Saved AI Solutions */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-purple-500" /> Saved AI Solutions ({data?.savedQuestions.length ?? 0})
        </h2>
        {!data || data.savedQuestions.length === 0 ? (
          <div className="rounded-2xl og-card p-6 text-sm text-[var(--text-muted)]">
            Save helpful diagnoses from the Photo Problem Solver or Tutor chat to revisit them anytime.
          </div>
        ) : (
          <div className="space-y-3">
            {data.savedQuestions.map((q) => (
              <div key={q.question_id} className="rounded-2xl og-card p-5 border border-[var(--border-subtle)] space-y-2">
                <div className="text-[11px] font-bold uppercase text-purple-500">
                  {q.mode === "photo_solver" ? "Photo Solver" : "AI Tutor"} • {q.application_type}
                </div>
                <div className="font-bold text-sm">{q.question}</div>
                <MarkdownText content={q.ai_response} />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Recently Viewed + Search History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-2xl og-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base flex items-center gap-2">
              <Clock className="h-4 w-4 text-blue-500" /> Recently Viewed
            </h2>
            {data && data.recentlyViewed.length > 0 && (
              <button onClick={() => void clearHistory("recently_viewed")} className="text-xs text-red-500 hover:underline cursor-pointer">
                Clear
              </button>
            )}
          </div>
          {!data || data.recentlyViewed.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">Items you inspect will appear here.</p>
          ) : (
            <div className="space-y-1.5">
              {data.recentlyViewed.map((rv) => (
                <button
                  key={rv.item_id}
                  onClick={() => void openRecent(rv.item_id)}
                  className="w-full text-left px-3 py-2 rounded-xl hover:bg-indigo-500/10 flex items-center justify-between text-xs cursor-pointer"
                >
                  <span className="font-semibold">{rv.title}</span>
                  <span className="uppercase text-[10px] text-[var(--text-muted)]">{rv.application_type}</span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl og-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base flex items-center gap-2">
              <History className="h-4 w-4 text-indigo-500" /> Search History
            </h2>
            {data && data.searchHistory.length > 0 && (
              <button onClick={() => void clearHistory("search_history")} className="text-xs text-red-500 hover:underline cursor-pointer">
                Clear
              </button>
            )}
          </div>
          {!data || data.searchHistory.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">Your recent searches will be logged here.</p>
          ) : (
            <div className="space-y-1.5">
              {data.searchHistory.map((sh) => (
                <div key={sh.search_id} className="px-3 py-2 rounded-xl bg-[var(--bg-elevated)]/50 flex items-center justify-between text-xs">
                  <span className="font-medium truncate">{sh.search_query}</span>
                  <span className="text-[11px] text-[var(--text-muted)] shrink-0 ml-2">{sh.result_count} hits</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <ContentDetailModal item={selectedItem} onClose={() => setSelectedItem(null)} />
    </div>
  );
}
