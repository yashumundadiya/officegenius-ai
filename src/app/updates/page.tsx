"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Database,
  ExternalLink,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  XCircle,
} from "lucide-react";
import { useAppContext } from "@/components/ThemeProvider";
import type { AppType, Difficulty, OfficeContentItem, PendingUpdateItem } from "@/lib/types";

interface LogRow {
  log_id: string;
  checked_at: string;
  sources_checked: number;
  new_detected: number;
  status: string;
  summary: string;
}

export default function UpdatesAndCmsPage() {
  const { showToast } = useAppContext();
  const [pending, setPending] = useState<PendingUpdateItem[]>([]);
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [checking, setChecking] = useState(false);
  const [lastCheckMsg, setLastCheckMsg] = useState<string | null>(null);

  // CMS Content Management state
  const [cmsItems, setCmsItems] = useState<OfficeContentItem[]>([]);
  const [cmsFilter, setCmsFilter] = useState("");
  const [formApp, setFormApp] = useState<AppType>("excel");
  const [formCategory, setFormCategory] = useState("Lookup");
  const [formTitle, setFormTitle] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formSyntax, setFormSyntax] = useState("");
  const [formExample, setFormExample] = useState("");
  const [formExplanation, setFormExplanation] = useState("");
  const [formDifficulty, setFormDifficulty] = useState<Difficulty>("intermediate");
  const [formSourceUrl, setFormSourceUrl] = useState("https://support.microsoft.com/en-us/excel");
  const [creating, setCreating] = useState(false);

  const loadAll = useCallback(async () => {
    const [updRes, contentRes] = await Promise.all([
      fetch("/api/updates"),
      fetch("/api/content"),
    ]);
    if (updRes.ok) {
      const d = await updRes.json();
      setPending(d.pendingUpdates ?? []);
      setLogs(d.logs ?? []);
    }
    if (contentRes.ok) {
      const c = await contentRes.json();
      setCmsItems(c.items ?? []);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const runUpdateCheck = async () => {
    setChecking(true);
    setLastCheckMsg(null);
    try {
      const res = await fetch("/api/updates/check", { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        setLastCheckMsg(data.summary);
        showToast(`Update check complete — ${data.newDetected} new candidate(s).`);
        void loadAll();
      } else {
        showToast(data.error || "Check failed.");
      }
    } finally {
      setChecking(false);
    }
  };

  const decideUpdate = async (id: string, status: "approved" | "rejected") => {
    const res = await fetch(`/api/updates/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      showToast(status === "approved" ? "Verified & published to Knowledge Base!" : "Update rejected.");
      void loadAll();
    }
  };

  const createContent = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          application_type: formApp,
          category: formCategory,
          title: formTitle,
          description: formDesc,
          syntax: formSyntax || null,
          example: formExample || null,
          explanation: formExplanation || formDesc,
          difficulty: formDifficulty,
          source_url: formSourceUrl || null,
          is_recent: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Validation failed.");
        return;
      }
      showToast(`Published "${data.item.title}" to database!`);
      setFormTitle("");
      setFormDesc("");
      setFormSyntax("");
      setFormExample("");
      setFormExplanation("");
      void loadAll();
    } finally {
      setCreating(false);
    }
  };

  const deleteContent = async (item: OfficeContentItem) => {
    if (!window.confirm(`Delete "${item.title}" from the database?`)) return;
    const res = await fetch(`/api/content/${encodeURIComponent(item.content_id)}`, { method: "DELETE" });
    if (res.ok) {
      showToast(`Deleted "${item.title}".`);
      void loadAll();
    }
  };

  const filteredCms = cmsItems
    .filter((i) => !cmsFilter.trim() || i.title.toLowerCase().includes(cmsFilter.toLowerCase()) || i.application_type.includes(cmsFilter.toLowerCase()))
    .slice(0, 15);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="rounded-3xl bg-gradient-to-br from-[#0c142d] via-[#1b1b4a] to-[#31135e] text-white p-6 sm:p-8 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold px-3 py-1 rounded-full bg-white/10">
            <RefreshCw className="h-3.5 w-3.5 text-purple-300" /> Verified Microsoft Docs Monitor & Expandable CMS
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Automatic Content Updates & Database CMS</h1>
          <p className="text-xs sm:text-sm text-indigo-100/85">
            Track official Microsoft Office documentation updates, validate pending entries before publishing, and add, update, or remove knowledge items without code changes.
          </p>
        </div>

        <button
          onClick={() => void runUpdateCheck()}
          disabled={checking}
          className="px-5 py-3 rounded-xl bg-white text-indigo-900 font-bold text-sm flex items-center justify-center gap-2 hover:bg-indigo-50 cursor-pointer shrink-0 shadow-lg disabled:opacity-60"
        >
          {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          Check Official Microsoft Docs
        </button>
      </div>

      {lastCheckMsg && (
        <div className="rounded-xl p-4 bg-indigo-500/10 border border-indigo-500/30 text-sm text-[var(--text-primary)]">
          <strong>Latest Check:</strong> {lastCheckMsg}
        </div>
      )}

      {/* Pending Review Queue */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold">
          Pending Update Verification Queue ({pending.filter((p) => p.status === "pending").length} pending)
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {pending.map((u) => (
            <div key={u.update_id} className="rounded-2xl og-card p-5 border border-[var(--border-subtle)] space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold uppercase">
                    <span className="px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
                      {u.application_type} • {u.category}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded ${
                        u.status === "approved"
                          ? "bg-emerald-500/15 text-emerald-500"
                          : u.status === "rejected"
                            ? "bg-rose-500/15 text-rose-500"
                            : "bg-amber-500/15 text-amber-500"
                      }`}
                    >
                      {u.status}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-purple-500/15 text-purple-500">{u.change_type}</span>
                  </div>
                  <h3 className="text-lg font-bold mt-1.5">{u.title}</h3>
                </div>
                <a
                  href={u.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-indigo-500 hover:underline flex items-center gap-1 shrink-0"
                >
                  Source <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{u.description}</p>
              {u.syntax && (
                <div className="og-mono text-[11px] px-2.5 py-1.5 rounded-lg bg-slate-950 text-indigo-200 truncate">
                  {u.syntax}
                </div>
              )}
              <div className="text-[11px] text-[var(--text-muted)]">
                <strong>Versions:</strong> {u.supported_versions} • <strong>Source:</strong> {u.source_name}
              </div>

              {u.status === "pending" && (
                <div className="flex gap-2 pt-2 border-t border-[var(--border-subtle)]">
                  <button
                    onClick={() => void decideUpdate(u.update_id, "approved")}
                    className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Validate & Publish
                  </button>
                  <button
                    onClick={() => void decideUpdate(u.update_id, "rejected")}
                    className="px-4 py-2 rounded-xl border border-rose-500/40 text-rose-500 hover:bg-rose-500/10 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Expandable CMS: Add New Entry */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={createContent} className="lg:col-span-5 rounded-2xl og-card p-5 space-y-3 h-fit">
          <h2 className="font-bold text-base flex items-center gap-2">
            <Plus className="h-4 w-4 text-indigo-500" /> Add New Office Content Entry
          </h2>
          <div className="grid grid-cols-2 gap-2.5">
            <select
              value={formApp}
              onChange={(e) => setFormApp(e.target.value as AppType)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-xs"
            >
              <option value="excel">Excel</option>
              <option value="word">Word</option>
              <option value="powerpoint">PowerPoint</option>
            </select>
            <select
              value={formDifficulty}
              onChange={(e) => setFormDifficulty(e.target.value as Difficulty)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-xs"
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>
          <input
            required
            placeholder="Category (e.g., Lookup, Page Setup, Motion)"
            value={formCategory}
            onChange={(e) => setFormCategory(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-xs"
          />
          <input
            required
            placeholder="Title / Function Name (e.g., XLOOKUP, TOROW)"
            value={formTitle}
            onChange={(e) => setFormTitle(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-xs"
          />
          <textarea
            required
            rows={2}
            placeholder="Short clear description"
            value={formDesc}
            onChange={(e) => setFormDesc(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-xs resize-none"
          />
          <input
            placeholder="Syntax (optional, e.g. TOROW(array, [ignore]))"
            value={formSyntax}
            onChange={(e) => setFormSyntax(e.target.value)}
            className="w-full og-mono rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-xs"
          />
          <input
            placeholder="Practical Example (optional)"
            value={formExample}
            onChange={(e) => setFormExample(e.target.value)}
            className="w-full og-mono rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-xs"
          />
          <textarea
            required
            rows={2}
            placeholder="Why is it used / explanation"
            value={formExplanation}
            onChange={(e) => setFormExplanation(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-xs resize-none"
          />
          <input
            placeholder="Official Microsoft Source URL"
            value={formSourceUrl}
            onChange={(e) => setFormSourceUrl(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={creating}
            className="w-full og-gradient-btn py-2.5 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            {creating ? "Saving..." : "Add to Database"}
          </button>
        </form>

        {/* Manage Existing Records */}
        <div className="lg:col-span-7 rounded-2xl og-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold text-base flex items-center gap-2">
              <Database className="h-4 w-4 text-blue-500" /> Manage Database Entries ({cmsItems.length})
            </h2>
            <input
              type="text"
              placeholder="Filter entries..."
              value={cmsFilter}
              onChange={(e) => setCmsFilter(e.target.value)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-1.5 text-xs outline-none focus:border-indigo-500"
            />
          </div>
          <div className="divide-y divide-[var(--border-subtle)] max-h-[420px] overflow-y-auto">
            {filteredCms.map((item) => (
              <div key={item.content_id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-semibold text-sm truncate">{item.title}</div>
                  <div className="text-[11px] text-[var(--text-muted)] uppercase">
                    {item.application_type} • {item.category} • {item.difficulty}
                  </div>
                </div>
                <button
                  onClick={() => void deleteContent(item)}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer shrink-0"
                  title="Delete entry"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Audit Logs */}
      {logs.length > 0 && (
        <section className="rounded-2xl og-card p-5 space-y-2">
          <h3 className="text-sm font-bold">Update Monitor Logs</h3>
          {logs.map((l) => (
            <div key={l.log_id} className="text-xs text-[var(--text-secondary)] flex flex-wrap justify-between gap-2 py-1.5 border-b border-[var(--border-subtle)] last:border-0">
              <span>{l.summary}</span>
              <span className="text-[var(--text-muted)]">{new Date(l.checked_at).toLocaleString()}</span>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
