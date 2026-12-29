"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Code2, Flame, Loader2, Sparkles, Trophy, XCircle } from "lucide-react";
import type { AppType, Difficulty, QuizQuestion } from "@/lib/types";

interface ProgressState {
  totalAttempts: number;
  correctAttempts: number;
  accuracy: number;
  byApp?: { application_type: string; attempts: number; correct: number }[];
}

export default function PracticePage() {
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [daily, setDaily] = useState<QuizQuestion | null>(null);
  const [dailyDate, setDailyDate] = useState("");
  const [progress, setProgress] = useState<ProgressState>({ totalAttempts: 0, correctAttempts: 0, accuracy: 0 });
  const [appFilter, setAppFilter] = useState<"all" | AppType>("all");
  const [diffFilter, setDiffFilter] = useState<"all" | Difficulty>("all");
  const [loading, setLoading] = useState(true);

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Record<string, { isCorrect: boolean; correctAnswer: string; explanation: string }>>({});
  const [gradingId, setGradingId] = useState<string | null>(null);

  const loadQuizzes = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (appFilter !== "all") qs.set("app", appFilter);
      if (diffFilter !== "all") qs.set("difficulty", diffFilter);
      const res = await fetch(`/api/practice?${qs.toString()}`);
      if (res.ok) {
        const d = await res.json();
        setQuestions(d.questions ?? []);
        setDaily(d.dailyChallenge ?? null);
        setDailyDate(d.dailyDate ?? "");
        if (d.progress) setProgress(d.progress);
      }
    } finally {
      setLoading(false);
    }
  }, [appFilter, diffFilter]);

  useEffect(() => {
    void loadQuizzes();
  }, [loadQuizzes]);

  const submitAnswer = async (quizId: string, overrideAnswer?: string) => {
    const answer = (overrideAnswer ?? answers[quizId] ?? "").trim();
    if (!answer) return;
    setGradingId(quizId);
    try {
      const res = await fetch("/api/practice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quizId, answer }),
      });
      if (res.ok) {
        const d = await res.json();
        setResults((prev) => ({
          ...prev,
          [quizId]: { isCorrect: d.isCorrect, correctAnswer: d.correctAnswer, explanation: d.explanation },
        }));
        if (d.progress) setProgress((prev) => ({ ...prev, ...d.progress }));
      }
    } finally {
      setGradingId(null);
    }
  };

  const renderCard = (q: QuizQuestion, highlight = false) => {
    const feedback = results[q.quiz_id];
    const currentVal = answers[q.quiz_id] ?? "";
    const isGrading = gradingId === q.quiz_id;

    return (
      <div
        key={`${highlight ? "daily-" : ""}${q.quiz_id}`}
        className={`rounded-2xl og-card p-5 space-y-3 border ${
          highlight ? "border-amber-500/45 bg-gradient-to-br from-amber-500/5 to-indigo-500/5" : "border-[var(--border-subtle)]"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[11px]">
            {highlight && (
              <span className="font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-600 dark:text-amber-300 flex items-center gap-1">
                <Flame className="h-3 w-3" /> Daily Challenge ({dailyDate})
              </span>
            )}
            <span className="uppercase font-bold px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
              {q.application_type}
            </span>
            <span className="capitalize px-2 py-0.5 rounded bg-slate-500/10 text-[var(--text-secondary)]">
              {q.difficulty}
            </span>
            <span className="px-2 py-0.5 rounded bg-purple-500/15 text-purple-600 dark:text-purple-300 flex items-center gap-1">
              {q.question_type === "formula" ? <Code2 className="h-3 w-3" /> : <Sparkles className="h-3 w-3" />}
              {q.question_type === "formula" ? "Formula Challenge" : "MCQ"}
            </span>
          </div>
          {feedback && (
            <span
              className={`text-xs font-bold flex items-center gap-1 ${
                feedback.isCorrect ? "text-emerald-500" : "text-rose-500"
              }`}
            >
              {feedback.isCorrect ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
              {feedback.isCorrect ? "Correct!" : "Try again"}
            </span>
          )}
        </div>

        <h3 className="font-bold text-sm sm:text-base">{q.prompt}</h3>
        {q.context_data && (
          <div className="text-xs px-3 py-2 rounded-lg bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
            <strong>Context:</strong> {q.context_data}
          </div>
        )}

        {q.question_type === "mcq" ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            {q.options.map((opt) => {
              const selected = currentVal === opt;
              const isCorrectOpt = feedback && opt === feedback.correctAnswer;
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={isGrading}
                  onClick={() => {
                    setAnswers((p) => ({ ...p, [q.quiz_id]: opt }));
                    void submitAnswer(q.quiz_id, opt);
                  }}
                  className={`text-left px-3.5 py-2.5 rounded-xl text-xs sm:text-sm border transition-all cursor-pointer ${
                    isCorrectOpt
                      ? "bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-200 font-semibold"
                      : selected && feedback && !feedback.isCorrect
                        ? "bg-rose-500/15 border-rose-500 text-rose-600 dark:text-rose-300"
                        : "border-[var(--border-subtle)] hover:border-indigo-500/50 bg-[var(--bg-app)]/50"
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitAnswer(q.quiz_id);
            }}
            className="flex flex-col sm:flex-row gap-2 pt-1"
          >
            <input
              type="text"
              value={currentVal}
              onChange={(e) => setAnswers((p) => ({ ...p, [q.quiz_id]: e.target.value }))}
              placeholder="Type Excel formula e.g. =SUM(B2:B10)"
              className="flex-1 og-mono rounded-xl border border-[var(--border-subtle)] bg-slate-950 text-emerald-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              disabled={isGrading || !currentVal.trim()}
              className="og-gradient-btn px-5 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1.5"
            >
              {isGrading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Check Formula"}
            </button>
          </form>
        )}

        {feedback && (
          <div
            className={`p-3.5 rounded-xl text-xs space-y-1 border ${
              feedback.isCorrect
                ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-800 dark:text-emerald-200"
                : "bg-amber-500/10 border-amber-500/25 text-[var(--text-secondary)]"
            }`}
          >
            {!feedback.isCorrect && (
              <div>
                <strong>Expected Answer:</strong> <code className="og-mono">{feedback.correctAnswer}</code>
              </div>
            )}
            <div>
              <strong>Explanation:</strong> {feedback.explanation}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-7">
      {/* Header + Progress Stats */}
      <div className="rounded-3xl bg-gradient-to-br from-[#0e1535] via-[#20194e] to-[#312e81] text-white p-6 sm:p-8 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold px-3 py-1 rounded-full bg-white/10">
            <Trophy className="h-3.5 w-3.5 text-amber-300" /> Interactive Practice & Quizzes
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">Practice & Formula Challenges</h1>
          <p className="text-sm text-indigo-100/85">
            Sharpen your skills with real Excel formula-writing challenges, MCQs across Excel, Word, and PowerPoint, instant grading, and tracked progress.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 shrink-0">
          <div className="rounded-2xl bg-white/10 border border-white/15 p-4 text-center">
            <div className="text-2xl font-extrabold">{progress.totalAttempts}</div>
            <div className="text-[11px] text-indigo-200">Attempted</div>
          </div>
          <div className="rounded-2xl bg-white/10 border border-white/15 p-4 text-center">
            <div className="text-2xl font-extrabold text-emerald-300">{progress.correctAttempts}</div>
            <div className="text-[11px] text-indigo-200">Correct</div>
          </div>
          <div className="rounded-2xl bg-white/10 border border-white/15 p-4 text-center">
            <div className="text-2xl font-extrabold text-amber-300">{progress.accuracy}%</div>
            <div className="text-[11px] text-indigo-200">Accuracy</div>
          </div>
        </div>
      </div>

      {/* Daily Learning Challenge */}
      {daily && renderCard(daily, true)}

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(["all", "excel", "word", "powerpoint"] as const).map((app) => (
            <button
              key={app}
              onClick={() => setAppFilter(app)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer border ${
                appFilter === app
                  ? "bg-indigo-600 text-white border-indigo-500"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
              }`}
            >
              {app === "all" ? "All Apps" : app}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(["all", "beginner", "intermediate", "advanced"] as const).map((d) => (
            <button
              key={d}
              onClick={() => setDiffFilter(d)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer border ${
                diffFilter === d
                  ? "bg-purple-600 text-white border-purple-500"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]"
              }`}
            >
              {d}
            </button>
          ))}
        </div>
      </div>

      {/* Question List */}
      {loading ? (
        <div className="py-12 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
        </div>
      ) : (
        <div className="space-y-4">{questions.map((q) => renderCard(q))}</div>
      )}
    </div>
  );
}
