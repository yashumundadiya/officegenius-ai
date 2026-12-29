"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Bot,
  Camera,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Presentation,
  RefreshCw,
  Sparkles,
  Trophy,
  Zap,
} from "lucide-react";
import { ContentDetailModal } from "@/components/ContentDetailModal";
import { GlobalSearch } from "@/components/GlobalSearch";
import type { OfficeContentItem, QuizQuestion } from "@/lib/types";

interface HealthCounts {
  excel: number;
  word: number;
  powerpoint: number;
  totalContent: number;
  tutorials: number;
  faqs: number;
  quizQuestions: number;
  pendingUpdates: number;
}

export default function HomePage() {
  const [counts, setCounts] = useState<HealthCounts>({
    excel: 109,
    word: 32,
    powerpoint: 25,
    totalContent: 166,
    tutorials: 10,
    faqs: 15,
    quizQuestions: 30,
    pendingUpdates: 5,
  });
  const [recentItems, setRecentItems] = useState<OfficeContentItem[]>([]);
  const [daily, setDaily] = useState<QuizQuestion | null>(null);
  const [selectedItem, setSelectedItem] = useState<OfficeContentItem | null>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.counts) setCounts(d.counts);
      })
      .catch(() => {});

    fetch("/api/content?recent=1")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.items) setRecentItems((d.items as OfficeContentItem[]).slice(0, 6));
      })
      .catch(() => {});

    fetch("/api/practice")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.dailyChallenge) setDaily(d.dailyChallenge);
      })
      .catch(() => {});
  }, []);

  const appCards = [
    {
      href: "/excel",
      title: "Microsoft Excel",
      count: `${counts.excel}+ formulas & tools`,
      desc: "Master Math, Logical, Lookup, Text, Date, Financial, Statistical functions plus Pivot Tables, Power Query, and Dynamic Arrays.",
      icon: FileSpreadsheet,
      accent: "from-emerald-500 to-teal-600",
      borderHover: "hover:border-emerald-500/50",
      highlights: ["XLOOKUP", "VLOOKUP", "SUMIFS", "Pivot Tables", "IFERROR", "TEXTSPLIT"],
    },
    {
      href: "/word",
      title: "Microsoft Word",
      count: `${counts.word}+ features & guides`,
      desc: "Learn Page Layout, Section Breaks, Styles, Table of Contents, Mail Merge, Track Changes, Citations, and ATS-friendly resumes.",
      icon: FileText,
      accent: "from-blue-500 to-indigo-600",
      borderHover: "hover:border-blue-500/50",
      highlights: ["Mail Merge", "Styles", "Section Breaks", "Table of Contents", "Track Changes"],
    },
    {
      href: "/powerpoint",
      title: "Microsoft PowerPoint",
      count: `${counts.powerpoint}+ presentation tools`,
      desc: "Create executive slide decks with Slide Master, Morph Transitions, 3D Models, Presenter View, Animations, and MP4 video exports.",
      icon: Presentation,
      accent: "from-orange-500 to-rose-600",
      borderHover: "hover:border-orange-500/50",
      highlights: ["Morph Transition", "Slide Master", "Presenter View", "3D Models", "Design Ideas"],
    },
  ];

  return (
    <div className="space-y-12">
      {/* Hero + Global Smart Search */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="text-center max-w-4xl mx-auto pt-4 sm:pt-8 space-y-5"
      >
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border border-indigo-500/25">
          <Sparkles className="h-3.5 w-3.5" />
          All-in-One Microsoft Office Knowledge & AI Problem-Solving Platform
        </div>

        <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08]">
          Learn Office. <span className="og-gradient-text">Solve Anything.</span> Work Smarter.
        </h1>

        <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-2xl mx-auto leading-relaxed">
          Search {counts.totalContent}+ verified Excel formulas, Word features, and PowerPoint tools—or upload a
          screenshot and let AI fix your Office problem step by step in English or Hindi.
        </p>

        <div className="pt-2">
          <GlobalSearch />
        </div>
      </motion.section>

      {/* Three Main Microsoft Office Sections */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">Explore Microsoft Office</h2>
            <p className="text-xs sm:text-sm text-[var(--text-muted)]">
              Beginner, intermediate, and advanced guides—no Office license required to learn.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Verified Microsoft docs</span>
            <span className="inline-flex items-center gap-1"><Zap className="h-3.5 w-3.5 text-amber-500" /> {counts.tutorials} step-by-step tutorials</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {appCards.map((card, idx) => {
            const Icon = card.icon;
            return (
              <motion.div
                key={card.href}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.08 }}
              >
                <Link
                  href={card.href}
                  className={`block h-full rounded-2xl og-card p-6 border border-[var(--border-subtle)] ${card.borderHover} hover:-translate-y-1 hover:shadow-2xl hover:shadow-indigo-950/15 transition-all group`}
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className={`h-12 w-12 rounded-2xl bg-gradient-to-br ${card.accent} flex items-center justify-center shadow-lg`}>
                      <Icon className="h-6 w-6 text-white" />
                    </div>
                    <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-500/10 text-[var(--text-secondary)]">
                      {card.count}
                    </span>
                  </div>

                  <h3 className="text-xl font-bold tracking-tight group-hover:text-indigo-500 transition-colors">
                    {card.title}
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)] mt-2 leading-relaxed">{card.desc}</p>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {card.highlights.map((h) => (
                      <span
                        key={h}
                        className="text-[11px] og-mono px-2 py-0.5 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)]"
                      >
                        {h}
                      </span>
                    ))}
                  </div>

                  <div className="mt-5 pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs font-semibold text-indigo-600 dark:text-indigo-300">
                    <span>Open module & tutorials</span>
                    <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* AI Superpowers Row */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Link
          href="/solver"
          className="rounded-2xl p-6 sm:p-7 bg-gradient-to-br from-[#0e1736] via-[#1b1647] to-[#2e1065] text-white border border-indigo-400/25 hover:border-indigo-400/60 transition-all shadow-xl group relative overflow-hidden"
        >
          <div className="relative z-10 space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-xs font-semibold text-purple-200">
              <Camera className="h-3.5 w-3.5" /> OCR + Vision Diagnosis
            </div>
            <h3 className="text-2xl font-bold tracking-tight">AI Photo Problem Solver</h3>
            <p className="text-sm text-indigo-100/85 leading-relaxed max-w-lg">
              Upload any screenshot or phone photo of an Excel #VALUE! / #N/A error, Word layout issue, or PowerPoint dialog. Get the root cause, corrected formula, steps, and prevention tips instantly.
            </p>
            <div className="pt-2 inline-flex items-center gap-2 text-sm font-semibold text-blue-300 group-hover:text-white transition-colors">
              Upload Screenshot <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>
        </Link>

        <Link
          href="/tutor"
          className="rounded-2xl p-6 sm:p-7 bg-gradient-to-br from-[#0a1931] via-[#102a5c] to-[#1e1b4b] text-white border border-blue-400/25 hover:border-blue-400/60 transition-all shadow-xl group relative overflow-hidden"
        >
          <div className="relative z-10 space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-xs font-semibold text-blue-200">
              <Bot className="h-3.5 w-3.5" /> English & Hindi Support
            </div>
            <h3 className="text-2xl font-bold tracking-tight">AI Personal Office Tutor</h3>
            <p className="text-sm text-blue-100/85 leading-relaxed max-w-lg">
              Chat naturally to learn formulas, build an automatic salary sheet, create a resume in Word, or design animated slides—complete with sample datasets and alternative solutions.
            </p>
            <div className="pt-2 inline-flex items-center gap-2 text-sm font-semibold text-purple-300 group-hover:text-white transition-colors">
              Start Learning Chat <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>
        </Link>
      </section>

      {/* Recently Added + Daily Challenge */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recently Added */}
        <div className="lg:col-span-2 rounded-2xl og-card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-lg font-bold flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-purple-500" /> Recently Added & Modern Features
              </h2>
              <p className="text-xs text-[var(--text-muted)]">Verified against official Microsoft 365 documentation</p>
            </div>
            <Link
              href="/updates"
              className="text-xs font-semibold text-indigo-500 hover:underline flex items-center gap-1"
            >
              <RefreshCw className="h-3.5 w-3.5" /> {counts.pendingUpdates} pending review
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {recentItems.map((item) => (
              <button
                key={item.content_id}
                onClick={() => setSelectedItem(item)}
                className="text-left rounded-xl p-3.5 border border-[var(--border-subtle)] hover:border-indigo-500/45 bg-[var(--bg-app)]/50 transition-all cursor-pointer"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-bold uppercase text-purple-600 dark:text-purple-300">
                    {item.application_type} • {item.category}
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-600 dark:text-purple-300 font-semibold">
                    NEW
                  </span>
                </div>
                <div className="font-bold text-sm">{item.title}</div>
                <div className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2">{item.description}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Daily Learning Challenge */}
        <div className="rounded-2xl og-card p-5 sm:p-6 flex flex-col justify-between border border-indigo-500/25">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-500 mb-2">
              <Trophy className="h-4 w-4" /> Daily Learning Challenge
            </div>
            {daily ? (
              <>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 uppercase">
                  {daily.application_type} • {daily.difficulty} • {daily.question_type}
                </span>
                <p className="text-sm font-semibold mt-3 leading-relaxed">{daily.prompt}</p>
                {daily.context_data && (
                  <p className="text-xs text-[var(--text-muted)] mt-2 p-2.5 rounded-lg bg-[var(--bg-elevated)]">
                    {daily.context_data}
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm text-[var(--text-muted)] mt-2">Loading today&apos;s challenge...</p>
            )}
          </div>

          <div className="mt-6 space-y-2.5">
            <Link
              href="/practice"
              className="w-full og-gradient-btn py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 shadow-md"
            >
              Solve Today&apos;s Challenge <ArrowRight className="h-4 w-4" />
            </Link>
            <div className="text-center text-[11px] text-[var(--text-muted)]">
              {counts.quizQuestions} MCQs & formula-writing challenges available
            </div>
          </div>
        </div>
      </section>

      <ContentDetailModal item={selectedItem} onClose={() => setSelectedItem(null)} />
    </div>
  );
}
