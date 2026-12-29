"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { SafeUser } from "@/lib/types";

interface AppContextValue {
  theme: "dark" | "light";
  toggleTheme: () => void;
  user: SafeUser | null;
  setUser: (u: SafeUser | null) => void;
  refreshUser: () => Promise<void>;
  bookmarkIds: Set<string>;
  toggleBookmark: (itemType: "content" | "tutorial" | "question", itemId: string) => Promise<boolean>;
  aiConfigured: boolean;
  toast: string | null;
  showToast: (msg: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [user, setUser] = useState<SafeUser | null>(null);
  const [bookmarkIds, setBookmarkIds] = useState<Set<string>>(new Set());
  const [aiConfigured, setAiConfigured] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3200);
  }, []);

  useEffect(() => {
    const saved = window.localStorage.getItem("og_theme");
    const initial: "dark" | "light" = saved === "light" ? "light" : "dark";
    setTheme(initial);
    document.documentElement.classList.toggle("dark", initial === "dark");
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      window.localStorage.setItem("og_theme", next);
      document.documentElement.classList.toggle("dark", next === "dark");
      return next;
    });
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me");
      if (res.ok) {
        const data = await res.json();
        setUser(data.user ?? null);
      }
    } catch {
      // ignore offline transient error
    }
  }, []);

  useEffect(() => {
    void refreshUser();
    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setAiConfigured(Boolean(d.aiConfigured));
      })
      .catch(() => {});
    fetch("/api/library")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.bookmarkIds) setBookmarkIds(new Set(d.bookmarkIds as string[]));
      })
      .catch(() => {});
  }, [refreshUser]);

  const toggleBookmark = useCallback(
    async (itemType: "content" | "tutorial" | "question", itemId: string) => {
      const key = `${itemType}:${itemId}`;
      const res = await fetch("/api/library", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle_bookmark", itemType, itemId }),
      });
      if (!res.ok) {
        showToast("Could not update bookmark.");
        return bookmarkIds.has(key);
      }
      const data = await res.json();
      setBookmarkIds((prev) => {
        const next = new Set(prev);
        if (data.bookmarked) next.add(key);
        else next.delete(key);
        return next;
      });
      showToast(data.bookmarked ? "Saved to your Library" : "Removed from Library");
      return Boolean(data.bookmarked);
    },
    [bookmarkIds, showToast]
  );

  return (
    <AppContext.Provider
      value={{ theme, toggleTheme, user, setUser, refreshUser, bookmarkIds, toggleBookmark, aiConfigured, toast, showToast }}
    >
      {children}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-[100] rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-2xl border border-indigo-400/30 dark:bg-indigo-600"
        >
          {toast}
        </div>
      )}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useAppContext must be used inside AppProvider");
  return ctx;
}
