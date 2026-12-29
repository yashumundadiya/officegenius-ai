"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bookmark,
  Bot,
  Camera,
  FileSpreadsheet,
  FileText,
  Home,
  LogOut,
  Menu,
  Moon,
  Presentation,
  RefreshCw,
  Sparkles,
  Sun,
  Trophy,
  User,
  X,
} from "lucide-react";
import { useAppContext } from "@/components/ThemeProvider";

const NAV_LINKS = [
  { href: "/", label: "Dashboard", icon: Home },
  { href: "/excel", label: "Excel", icon: FileSpreadsheet, badgeColor: "text-emerald-500" },
  { href: "/word", label: "Word", icon: FileText, badgeColor: "text-blue-500" },
  { href: "/powerpoint", label: "PowerPoint", icon: Presentation, badgeColor: "text-orange-500" },
  { href: "/solver", label: "Photo Solver", icon: Camera, highlight: true },
  { href: "/tutor", label: "AI Tutor", icon: Bot, highlight: true },
  { href: "/practice", label: "Practice", icon: Trophy },
  { href: "/library", label: "Library", icon: Bookmark },
  { href: "/updates", label: "Updates & CMS", icon: RefreshCw },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { theme, toggleTheme, user, setUser, showToast } = useAppContext();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    showToast("Signed out — browsing as guest.");
  };

  return (
    <div className="min-h-screen flex flex-col og-mesh">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 og-glass border-b border-[var(--border-subtle)]">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand */}
          <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
            <div className="h-9 w-9 rounded-xl og-gradient-btn flex items-center justify-center shadow-lg shadow-indigo-500/25 group-hover:scale-105 transition-transform">
              <Sparkles className="h-5 w-5 text-white" />
            </div>
            <div className="leading-tight">
              <div className="font-bold tracking-tight text-[15px] sm:text-base">
                OFFICE<span className="og-gradient-text">GENIUS</span>{" "}
                <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 align-middle">
                  AI
                </span>
              </div>
              <div className="text-[10px] text-[var(--text-muted)] hidden sm:block">
                Learn Office. Solve Anything. Work Smarter.
              </div>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden xl:flex items-center gap-1">
            {NAV_LINKS.map((link) => {
              const Icon = link.icon;
              const active = pathname === link.href || (link.href !== "/" && pathname.startsWith(link.href));
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                    active
                      ? "bg-indigo-600/15 text-indigo-600 dark:text-indigo-300 border border-indigo-500/30"
                      : "text-[var(--text-secondary)] hover:bg-slate-500/10 hover:text-[var(--text-primary)] border border-transparent"
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${link.badgeColor ?? (link.highlight ? "text-purple-500" : "")}`} />
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Right controls */}
          <div className="flex items-center gap-2">
            <button
              onClick={toggleTheme}
              aria-label="Toggle light and dark theme"
              className="h-9 w-9 rounded-lg flex items-center justify-center border border-[var(--border-subtle)] hover:bg-slate-500/10 transition-colors cursor-pointer"
            >
              {theme === "dark" ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-indigo-600" />}
            </button>

            {user ? (
              <div className="hidden sm:flex items-center gap-2 pl-2 pr-1 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                <div className="h-6 w-6 rounded-full og-gradient-btn flex items-center justify-center text-[11px] font-bold">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <span className="text-xs font-medium max-w-[100px] truncate">{user.name}</span>
                <button
                  onClick={handleLogout}
                  title="Sign out"
                  className="p-1.5 rounded-md hover:bg-red-500/15 text-[var(--text-muted)] hover:text-red-500 transition-colors cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <Link
                href="/auth"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold og-gradient-btn shadow-md shadow-indigo-500/20 transition-all"
              >
                <User className="h-3.5 w-3.5" />
                Sign In
              </Link>
            )}

            <button
              onClick={() => setMobileOpen((o) => !o)}
              aria-label="Toggle navigation menu"
              className="xl:hidden h-9 w-9 rounded-lg flex items-center justify-center border border-[var(--border-subtle)] hover:bg-slate-500/10 cursor-pointer"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile/Tablet Drawer */}
        {mobileOpen && (
          <div className="xl:hidden border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
            {NAV_LINKS.map((link) => {
              const Icon = link.icon;
              const active = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium ${
                    active
                      ? "bg-indigo-600/15 text-indigo-600 dark:text-indigo-300 border border-indigo-500/30"
                      : "text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:bg-slate-500/10"
                  }`}
                >
                  <Icon className={`h-4 w-4 ${link.badgeColor ?? ""}`} />
                  {link.label}
                </Link>
              );
            })}
            <div className="col-span-2 sm:col-span-3 pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between">
              {user ? (
                <>
                  <span className="text-xs text-[var(--text-muted)]">Signed in as {user.email}</span>
                  <button
                    onClick={() => {
                      void handleLogout();
                      setMobileOpen(false);
                    }}
                    className="text-xs font-semibold text-red-500 px-3 py-1.5 rounded-lg border border-red-500/30"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <Link
                  href="/auth"
                  onClick={() => setMobileOpen(false)}
                  className="w-full text-center py-2.5 rounded-xl text-sm font-semibold og-gradient-btn"
                >
                  Sign In / Create Free Account (Guest access always enabled)
                </Link>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-[1440px] px-4 sm:px-6 py-6 sm:py-8">
        {children}
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/70">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--text-muted)]">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-indigo-500" />
            <span className="font-semibold text-[var(--text-primary)]">OFFICEGENIUS AI</span>
            <span>— Learn. Search. Solve. Master Office.</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link href="/excel" className="hover:text-[var(--text-primary)]">Excel</Link>
            <Link href="/word" className="hover:text-[var(--text-primary)]">Word</Link>
            <Link href="/powerpoint" className="hover:text-[var(--text-primary)]">PowerPoint</Link>
            <Link href="/solver" className="hover:text-[var(--text-primary)]">Photo Solver</Link>
            <Link href="/tutor" className="hover:text-[var(--text-primary)]">AI Tutor</Link>
            <Link href="/practice" className="hover:text-[var(--text-primary)]">Practice</Link>
            <Link href="/updates" className="hover:text-[var(--text-primary)]">Content Updates</Link>
          </div>
          <div>Free & accessible — no Office license required to learn.</div>
        </div>
      </footer>
    </div>
  );
}
