"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Bookmark,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Clock,
  FileSpreadsheet,
  FileText,
  Flame,
  HelpCircle,
  Presentation,
  Search,
  Sparkles,
} from "lucide-react";
import { ContentDetailModal } from "@/components/ContentDetailModal";
import { useAppContext } from "@/components/ThemeProvider";
import type { AppType, Difficulty, FaqItem, OfficeContentItem, TutorialItem } from "@/lib/types";

const APP_META: Record<
  AppType,
  {
    name: string;
    subtitle: string;
    gradient: string;
    badge: string;
    icon: React.ComponentType<{ className?: string }>;
    placeholder: string;
  }
> = {
  excel: {
    name: "Microsoft Excel",
    subtitle: "Master formulas, lookup functions, financial modeling, Pivot Tables, Power Query & Dynamic Arrays.",
    gradient: "from-emerald-600 to-teal-700",
    badge: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30",
    icon: FileSpreadsheet,
    placeholder: "Search Excel formulas (e.g. XLOOKUP, SUMIFS, Pivot Tables, EMI)...",
  },
  word: {
    name: "Microsoft Word",
    subtitle: "Step-by-step mastery of layout, Styles, Table of Contents, Mail Merge, Track Changes & document design.",
    gradient: "from-blue-600 to-indigo-700",
    badge: "bg-blue-500/15 text-blue-600 dark:text-blue-300 border-blue-500/30",
    icon: FileText,
    placeholder: "Search Word features (e.g. Mail Merge, Section Breaks, Resume, Margins)...",
  },
  powerpoint: {
    name: "Microsoft PowerPoint",
    subtitle: "Create unforgettable presentations with Slide Master, Morph Transitions, 3D Models & Presenter View.",
    gradient: "from-orange-500 to-rose-600",
    badge: "bg-orange-500/15 text-orange-600 dark:text-orange-300 border-orange-500/30",
    icon: Presentation,
    placeholder: "Search PowerPoint tools (e.g. Morph, Slide Master, Animations, Export MP4)...",
  },
};

export function OfficeModulePage({ app }: { app: AppType }) {
  const meta = APP_META[app];
  const Icon = meta.icon;
  const { bookmarkIds, toggleBookmark } = useAppContext();

  const [items, setItems] = useState<OfficeContentItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [tutorials, setTutorials] = useState<TutorialItem[]>([]);
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedDifficulty, setSelectedDifficulty] = useState<"all" | Difficulty>("all");
  const [tutorialDifficulty, setTutorialDifficulty] = useState<"all" | Difficulty>("all");
  const [selectedItem, setSelectedItem] = useState<OfficeContentItem | null>(null);
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);
  const [expandedTutId, setExpandedTutId] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      fetch(`/api/content?app=${app}`).then((r) => r.json()),
      fetch(`/api/tutorials?app=${app}`).then((r) => r.json()),
      fetch(`/api/faqs?app=${app}`).then((r) => r.json()),
    ])
      .then(([cData, tData, fData]) => {
        setItems(cData.items ?? []);
        setCategories(cData.categories ?? []);
        setTutorials(tData.items ?? []);
        setFaqs(fData.items ?? []);
      })
      .finally(() => setLoading(false));
  }, [app]);

  const popularItems = useMemo(() => items.filter((i) => i.is_popular).slice(0, 8), [items]);
  const recentItems = useMemo(() => items.filter((i) => i.is_recent).slice(0, 6), [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedCategory !== "all" && item.category !== selectedCategory) return false;
      if (selectedDifficulty !== "all" && item.difficulty !== selectedDifficulty) return false;
      if (q) {
        const hay = `${item.title} ${item.description} ${item.category} ${item.syntax ?? ""} ${item.keywords.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, search, selectedCategory, selectedDifficulty]);

  const filteredTutorials = useMemo(() => {
    if (tutorialDifficulty === "all") return tutorials;
    return tutorials.filter((t) => t.difficulty === tutorialDifficulty);
  }, [tutorials, tutorialDifficulty]);

  const openRelatedByTitle = (title: string) => {
    const match = items.find((i) => i.title.toLowerCase() === title.toLowerCase());
    if (match) setSelectedItem(match);
  };

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <section className={`rounded-3xl bg-gradient-to-br ${meta.gradient} text-white p-6 sm:p-8 shadow-xl`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold px-3 py-1 rounded-full bg-white/15">
              <Icon className="h-4 w-4" />
              {items.length} Verified Entries • {tutorials.length} Tutorials
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">{meta.name}</h1>
            <p className="text-sm sm:text-base text-white/90 leading-relaxed">{meta.subtitle}</p>
          </div>
          <div className="w-full md:w-[380px]">
            <div className="flex items-center gap-2 rounded-2xl bg-white/95 text-slate-900 px-3.5 py-2.5 shadow-lg">
              <Search className="h-4 w-4 text-slate-500 shrink-0" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={meta.placeholder}
                className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Popular Strip */}
      {popularItems.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
            <Flame className="h-4 w-4 text-amber-500" /> Popular {app === "excel" ? "Formulas & Tools" : "Features"}
          </h2>
          <div className="flex flex-wrap gap-2">
            {popularItems.map((item) => (
              <button
                key={item.content_id}
                onClick={() => setSelectedItem(item)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all hover:scale-[1.02] cursor-pointer ${meta.badge}`}
              >
                {item.title}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Filter Bar + Complete Reference Grid */}
      <section className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Categories */}
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => setSelectedCategory("all")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer border transition-colors ${
                selectedCategory === "all"
                  ? "bg-indigo-600 text-white border-indigo-500"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
              }`}
            >
              All ({items.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer border transition-colors ${
                  selectedCategory === cat
                    ? "bg-indigo-600 text-white border-indigo-500"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-indigo-500/40"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Difficulty Filter */}
          <div className="flex items-center gap-1.5 shrink-0">
            {(["all", "beginner", "intermediate", "advanced"] as const).map((diff) => (
              <button
                key={diff}
                onClick={() => setSelectedDifficulty(diff)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium capitalize cursor-pointer border ${
                  selectedDifficulty === diff
                    ? "bg-purple-600 text-white border-purple-500"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]"
                }`}
              >
                {diff}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-44 rounded-2xl og-card animate-pulse" />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="rounded-2xl og-card p-10 text-center text-sm text-[var(--text-muted)]">
            No entries match your filters. Try clearing the search query or selecting &ldquo;All&rdquo;.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredItems.map((item) => {
              const saved = bookmarkIds.has(`content:${item.content_id}`);
              return (
                <div
                  key={item.content_id}
                  onClick={() => setSelectedItem(item)}
                  className="rounded-2xl og-card p-4 border border-[var(--border-subtle)] hover:border-indigo-500/50 hover:shadow-lg transition-all cursor-pointer flex flex-col justify-between group"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
                        {item.category}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {item.is_recent && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-600 dark:text-purple-300">
                            NEW
                          </span>
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            void toggleBookmark("content", item.content_id);
                          }}
                          className="text-[var(--text-muted)] hover:text-indigo-500 cursor-pointer"
                          aria-label="Bookmark item"
                        >
                          <Bookmark className={`h-4 w-4 ${saved ? "fill-indigo-500 text-indigo-500" : ""}`} />
                        </button>
                      </div>
                    </div>
                    <h3 className="font-bold text-base group-hover:text-indigo-500 transition-colors">
                      {item.title}
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2 leading-relaxed">
                      {item.description}
                    </p>
                    {item.syntax && (
                      <div className="mt-2.5 og-mono text-[11px] px-2.5 py-1.5 rounded-lg bg-slate-950 text-indigo-200 truncate">
                        {item.syntax}
                      </div>
                    )}
                    {item.example && (
                      <div className="mt-2 text-[11px] text-emerald-600 dark:text-emerald-300 truncate">
                        <strong>Ex:</strong> <span className="og-mono">{item.example}</span>
                      </div>
                    )}
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                    <span className="capitalize font-medium">{item.difficulty}</span>
                    <span className="text-indigo-500 font-semibold group-hover:underline">View full guide →</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Recently Added Section */}
      {recentItems.length > 0 && (
        <section className="rounded-2xl og-card p-5 sm:p-6 border border-purple-500/25">
          <h2 className="text-lg font-bold flex items-center gap-2 mb-3">
            <Sparkles className="h-4 w-4 text-purple-500" /> Recently Added {meta.name} Features
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {recentItems.map((item) => (
              <button
                key={item.content_id}
                onClick={() => setSelectedItem(item)}
                className="text-left p-3.5 rounded-xl bg-[var(--bg-elevated)]/60 border border-[var(--border-subtle)] hover:border-purple-500/45 transition-all cursor-pointer"
              >
                <div className="font-bold text-sm">{item.title}</div>
                <p className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2">{item.description}</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Beginner / Intermediate / Advanced Tutorials */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-indigo-500" /> Practical Step-by-Step Tutorials
          </h2>
          <div className="flex items-center gap-1.5">
            {(["all", "beginner", "intermediate", "advanced"] as const).map((diff) => (
              <button
                key={diff}
                onClick={() => setTutorialDifficulty(diff)}
                className={`px-3 py-1 rounded-lg text-xs font-medium capitalize cursor-pointer border ${
                  tutorialDifficulty === diff
                    ? "bg-indigo-600 text-white border-indigo-500"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]"
                }`}
              >
                {diff}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredTutorials.map((tut) => {
            const expanded = expandedTutId === tut.tutorial_id;
            const saved = bookmarkIds.has(`tutorial:${tut.tutorial_id}`);
            return (
              <div key={tut.tutorial_id} className="rounded-2xl og-card p-5 border border-[var(--border-subtle)]">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="capitalize font-semibold px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
                        {tut.difficulty}
                      </span>
                      <span className="flex items-center gap-1 text-[var(--text-muted)]">
                        <Clock className="h-3 w-3" /> {tut.estimated_minutes} min
                      </span>
                    </div>
                    <h3 className="font-bold text-base">{tut.title}</h3>
                    <p className="text-xs text-[var(--text-secondary)]">{tut.summary}</p>
                  </div>
                  <button
                    onClick={() => void toggleBookmark("tutorial", tut.tutorial_id)}
                    className="p-1.5 text-[var(--text-muted)] hover:text-indigo-500 cursor-pointer shrink-0"
                    aria-label="Save tutorial"
                  >
                    <Bookmark className={`h-4 w-4 ${saved ? "fill-indigo-500 text-indigo-500" : ""}`} />
                  </button>
                </div>

                {tut.sample_data && (
                  <pre className="mt-3 og-mono text-[11px] p-2.5 rounded-lg bg-slate-950 text-emerald-200 overflow-x-auto whitespace-pre-wrap">
                    {tut.sample_data}
                  </pre>
                )}

                <button
                  onClick={() => setExpandedTutId(expanded ? null : tut.tutorial_id)}
                  className="mt-3 text-xs font-semibold text-indigo-500 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  {expanded ? "Hide step-by-step instructions" : `View ${tut.steps.length} step-by-step instructions`}
                  {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                </button>

                {expanded && (
                  <ol className="mt-3 space-y-2.5 pt-3 border-t border-[var(--border-subtle)]">
                    {tut.steps.map((s, idx) => (
                      <li key={idx} className="text-xs flex gap-2.5">
                        <span className="h-5 w-5 rounded-full bg-indigo-500/15 text-indigo-500 font-bold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <div>
                          <div className="font-semibold text-[var(--text-primary)]">{s.title}</div>
                          <div className="text-[var(--text-secondary)] mt-0.5 leading-relaxed">{s.detail}</div>
                          {s.tip && <div className="text-amber-600 dark:text-amber-300 mt-0.5">💡 Tip: {s.tip}</div>}
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* FAQs */}
      <section className="space-y-3">
        <h2 className="text-xl font-bold flex items-center gap-2">
          <HelpCircle className="h-5 w-5 text-blue-500" /> Frequently Asked Questions
        </h2>
        <div className="space-y-2.5">
          {faqs.map((faq) => {
            const isOpen = openFaqId === faq.faq_id;
            return (
              <div key={faq.faq_id} className="rounded-xl og-card border border-[var(--border-subtle)] overflow-hidden">
                <button
                  onClick={() => setOpenFaqId(isOpen ? null : faq.faq_id)}
                  className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 font-semibold text-sm cursor-pointer hover:bg-slate-500/5"
                >
                  <span>{faq.question}</span>
                  {isOpen ? <ChevronUp className="h-4 w-4 shrink-0" /> : <ChevronDown className="h-4 w-4 shrink-0" />}
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 text-sm text-[var(--text-secondary)] leading-relaxed border-t border-[var(--border-subtle)] pt-3">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <ContentDetailModal
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
        onSelectRelated={openRelatedByTitle}
      />
    </div>
  );
}
