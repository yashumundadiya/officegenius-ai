"use client";

import React from "react";

/**
 * Lightweight, XSS-safe Markdown renderer for AI Tutor responses.
 * Renders headings, bold, inline code, bullet/numbered lists, and Markdown tables as pure React nodes.
 */
function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={idx} className="font-semibold text-[var(--text-primary)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={idx}
          className="og-mono text-[12px] px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-700 dark:text-indigo-200 border border-indigo-500/20"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function MarkdownText({ content }: { content: string }) {
  const lines = content.split("\n");
  const elements: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trimEnd();

    // Code block ```
    if (line.trim().startsWith("```")) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      elements.push(
        <pre
          key={`code-${i}`}
          className="og-mono text-xs p-3.5 rounded-xl bg-slate-950 text-indigo-100 border border-indigo-500/25 overflow-x-auto my-2"
        >
          <code>{codeLines.join("\n")}</code>
        </pre>
      );
      i++;
      continue;
    }

    // Markdown table
    if (line.includes("|") && i + 1 < lines.length && lines[i + 1].trim().match(/^\|?[\s:-]+\|/)) {
      const headerCells = line
        .split("|")
        .map((c) => c.trim())
        .filter((c) => c.length > 0);
      i += 2; // skip separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes("|") && lines[i].trim().length > 0) {
        rows.push(
          lines[i]
            .split("|")
            .map((c) => c.trim())
            .filter((c) => c.length > 0)
        );
        i++;
      }
      elements.push(
        <div key={`tbl-${i}`} className="overflow-x-auto my-2.5 rounded-xl border border-[var(--border-subtle)]">
          <table className="w-full text-xs text-left">
            <thead className="bg-indigo-500/10">
              <tr>
                {headerCells.map((h, hi) => (
                  <th key={hi} className="px-3 py-2 font-semibold border-b border-[var(--border-subtle)]">
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, ri) => (
                <tr key={ri} className="border-b border-[var(--border-subtle)] last:border-0">
                  {r.map((cell, ci) => (
                    <td key={ci} className="px-3 py-1.5 text-[var(--text-secondary)]">
                      {renderInline(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Headings
    if (line.startsWith("### ")) {
      elements.push(
        <h4 key={i} className="text-sm font-bold mt-3 mb-1 text-[var(--text-primary)]">
          {renderInline(line.slice(4))}
        </h4>
      );
    } else if (line.startsWith("## ")) {
      elements.push(
        <h3 key={i} className="text-base font-bold mt-3 mb-1 text-[var(--text-primary)]">
          {renderInline(line.slice(3))}
        </h3>
      );
    } else if (line.startsWith("- ") || line.startsWith("* ")) {
      elements.push(
        <div key={i} className="flex gap-2 pl-1 text-sm text-[var(--text-secondary)] leading-relaxed">
          <span className="text-indigo-500 mt-0.5">•</span>
          <span>{renderInline(line.slice(2))}</span>
        </div>
      );
    } else if (/^\d+\.\s/.test(line.trim())) {
      const m = line.trim().match(/^(\d+\.)\s(.*)$/);
      elements.push(
        <div key={i} className="flex gap-2 pl-1 text-sm text-[var(--text-secondary)] leading-relaxed">
          <span className="font-semibold text-indigo-500 shrink-0">{m?.[1]}</span>
          <span>{renderInline(m?.[2] ?? "")}</span>
        </div>
      );
    } else if (line.trim().length === 0) {
      elements.push(<div key={i} className="h-1.5" />);
    } else {
      elements.push(
        <p key={i} className="text-sm text-[var(--text-secondary)] leading-relaxed">
          {renderInline(line)}
        </p>
      );
    }
    i++;
  }

  return <div className="space-y-1">{elements}</div>;
}
