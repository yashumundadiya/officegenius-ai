import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  EXCEL_CONTENT,
  WORD_CONTENT,
  POWERPOINT_CONTENT,
  INITIAL_TUTORIALS,
  INITIAL_FAQS,
  INITIAL_QUIZ_QUESTIONS,
  INITIAL_PENDING_UPDATES,
} from "@/lib/seed-data";
import type {
  OfficeContentItem,
  TutorialItem,
  FaqItem,
  QuizQuestion,
  PendingUpdateItem,
  UserQuestionItem,
} from "@/lib/types";

const globalForDb = globalThis as unknown as {
  __officeGeniusDb?: DatabaseSync;
  __officeGeniusSeeded?: boolean;
};

function getDbPath(): string {
  const configured = process.env.DATABASE_PATH;
  if (configured) {
    return path.isAbsolute(configured) ? configured : path.join(process.cwd(), configured);
  }
  if (process.env.VERCEL) {
    return "/tmp/officegenius/officegenius.db";
  }
  return path.join(process.cwd(), "data", "officegenius.db");
}

function initSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      user_id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
      preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'hi')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS office_content (
      content_id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      application_type TEXT NOT NULL CHECK (application_type IN ('excel', 'word', 'powerpoint')),
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      syntax TEXT,
      example TEXT,
      example_result TEXT,
      explanation TEXT NOT NULL,
      what_is_it TEXT,
      why_used TEXT,
      where_to_find TEXT,
      how_to_use TEXT,
      steps TEXT NOT NULL DEFAULT '[]',
      common_mistakes TEXT NOT NULL DEFAULT '[]',
      shortcuts TEXT NOT NULL DEFAULT '[]',
      related_items TEXT NOT NULL DEFAULT '[]',
      keywords TEXT NOT NULL DEFAULT '[]',
      difficulty TEXT NOT NULL CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
      supported_versions TEXT NOT NULL,
      is_popular INTEGER NOT NULL DEFAULT 0,
      is_recent INTEGER NOT NULL DEFAULT 0,
      source_url TEXT,
      last_verified_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_content_app ON office_content(application_type);
    CREATE INDEX IF NOT EXISTS idx_content_cat ON office_content(category);
    CREATE INDEX IF NOT EXISTS idx_content_diff ON office_content(difficulty);
    CREATE INDEX IF NOT EXISTS idx_content_recent ON office_content(is_recent);

    CREATE TABLE IF NOT EXISTS tutorials (
      tutorial_id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      application_type TEXT NOT NULL CHECK (application_type IN ('excel', 'word', 'powerpoint')),
      category TEXT NOT NULL,
      summary TEXT NOT NULL,
      steps TEXT NOT NULL DEFAULT '[]',
      example TEXT,
      sample_data TEXT,
      estimated_minutes INTEGER NOT NULL DEFAULT 10,
      difficulty TEXT NOT NULL CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
      is_recent INTEGER NOT NULL DEFAULT 0,
      source_url TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS faqs (
      faq_id TEXT PRIMARY KEY,
      application_type TEXT NOT NULL CHECK (application_type IN ('excel', 'word', 'powerpoint')),
      question TEXT NOT NULL UNIQUE,
      answer TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_questions (
      question_id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      user_id TEXT,
      mode TEXT NOT NULL CHECK (mode IN ('tutor', 'photo_solver')),
      application_type TEXT NOT NULL DEFAULT 'general' CHECK (application_type IN ('excel', 'word', 'powerpoint', 'general')),
      question TEXT NOT NULL,
      image_url TEXT,
      ai_response TEXT NOT NULL,
      structured_response TEXT,
      interaction_id TEXT,
      language TEXT NOT NULL DEFAULT 'en',
      is_saved INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_questions_owner ON user_questions(owner_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS bookmarks (
      bookmark_id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      user_id TEXT,
      item_type TEXT NOT NULL CHECK (item_type IN ('content', 'tutorial', 'question')),
      item_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE (owner_id, item_type, item_id)
    );

    CREATE TABLE IF NOT EXISTS collections (
      collection_id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      user_id TEXT,
      name TEXT NOT NULL,
      description TEXT,
      color TEXT NOT NULL DEFAULT '#6366f1',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS collection_items (
      id TEXT PRIMARY KEY,
      collection_id TEXT NOT NULL,
      item_type TEXT NOT NULL CHECK (item_type IN ('content', 'tutorial', 'question')),
      item_id TEXT NOT NULL,
      added_at TEXT NOT NULL,
      UNIQUE (collection_id, item_type, item_id),
      FOREIGN KEY (collection_id) REFERENCES collections(collection_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS search_history (
      search_id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      search_query TEXT NOT NULL,
      application_filter TEXT,
      result_count INTEGER NOT NULL DEFAULT 0,
      timestamp TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS recently_viewed (
      view_id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      item_type TEXT NOT NULL CHECK (item_type IN ('content', 'tutorial')),
      item_id TEXT NOT NULL,
      viewed_at TEXT NOT NULL,
      UNIQUE (owner_id, item_type, item_id)
    );

    CREATE TABLE IF NOT EXISTS pending_updates (
      update_id TEXT PRIMARY KEY,
      application_type TEXT NOT NULL CHECK (application_type IN ('excel', 'word', 'powerpoint')),
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      syntax TEXT,
      example TEXT,
      explanation TEXT,
      difficulty TEXT NOT NULL DEFAULT 'intermediate' CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
      supported_versions TEXT NOT NULL DEFAULT 'Microsoft 365',
      source_url TEXT NOT NULL,
      source_name TEXT NOT NULL,
      change_type TEXT NOT NULL DEFAULT 'new' CHECK (change_type IN ('new', 'modified')),
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
      detected_at TEXT NOT NULL,
      verified_at TEXT,
      UNIQUE (application_type, title)
    );

    CREATE TABLE IF NOT EXISTS quiz_questions (
      quiz_id TEXT PRIMARY KEY,
      application_type TEXT NOT NULL CHECK (application_type IN ('excel', 'word', 'powerpoint')),
      difficulty TEXT NOT NULL CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
      question_type TEXT NOT NULL CHECK (question_type IN ('mcq', 'formula')),
      prompt TEXT NOT NULL UNIQUE,
      context_data TEXT,
      options TEXT NOT NULL DEFAULT '[]',
      correct_answer TEXT NOT NULL,
      accepted_answers TEXT NOT NULL DEFAULT '[]',
      explanation TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS quiz_attempts (
      attempt_id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      quiz_id TEXT NOT NULL,
      submitted_answer TEXT NOT NULL,
      is_correct INTEGER NOT NULL,
      attempted_at TEXT NOT NULL,
      FOREIGN KEY (quiz_id) REFERENCES quiz_questions(quiz_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS update_check_logs (
      log_id TEXT PRIMARY KEY,
      checked_at TEXT NOT NULL,
      sources_checked INTEGER NOT NULL,
      new_detected INTEGER NOT NULL,
      status TEXT NOT NULL,
      summary TEXT NOT NULL
    );
  `);
}

function seedDatabase(db: DatabaseSync): void {
  const now = new Date().toISOString();

  const contentCountRow = db.prepare("SELECT COUNT(*) as cnt FROM office_content").get() as { cnt: number };
  if (contentCountRow.cnt === 0) {
    const insertContent = db.prepare(`
      INSERT OR IGNORE INTO office_content (
        content_id, slug, application_type, category, title, description, syntax, example,
        example_result, explanation, what_is_it, why_used, where_to_find, how_to_use,
        steps, common_mistakes, shortcuts, related_items, keywords, difficulty,
        supported_versions, is_popular, is_recent, source_url, last_verified_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const allContent = [...EXCEL_CONTENT, ...WORD_CONTENT, ...POWERPOINT_CONTENT];
    db.exec("BEGIN");
    try {
      for (const item of allContent) {
        insertContent.run(
          crypto.randomUUID(),
          item.slug,
          item.application_type,
          item.category,
          item.title,
          item.description,
          item.syntax ?? null,
          item.example ?? null,
          item.example_result ?? null,
          item.explanation,
          item.what_is_it ?? null,
          item.why_used ?? null,
          item.where_to_find ?? null,
          item.how_to_use ?? null,
          JSON.stringify(item.steps ?? []),
          JSON.stringify(item.common_mistakes ?? []),
          JSON.stringify(item.shortcuts ?? []),
          JSON.stringify(item.related_items ?? []),
          JSON.stringify(item.keywords ?? []),
          item.difficulty,
          item.supported_versions,
          item.is_popular ? 1 : 0,
          item.is_recent ? 1 : 0,
          item.source_url ?? null,
          item.last_verified_at ?? now,
          now,
          now
        );
      }
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }

  const tutCountRow = db.prepare("SELECT COUNT(*) as cnt FROM tutorials").get() as { cnt: number };
  if (tutCountRow.cnt === 0) {
    const insertTut = db.prepare(`
      INSERT OR IGNORE INTO tutorials (
        tutorial_id, slug, title, application_type, category, summary, steps, example,
        sample_data, estimated_minutes, difficulty, is_recent, source_url, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const t of INITIAL_TUTORIALS) {
      insertTut.run(
        crypto.randomUUID(),
        t.slug,
        t.title,
        t.application_type,
        t.category,
        t.summary,
        JSON.stringify(t.steps),
        t.example ?? null,
        t.sample_data ?? null,
        t.estimated_minutes,
        t.difficulty,
        t.is_recent ? 1 : 0,
        t.source_url ?? null,
        now,
        now
      );
    }
  }

  const faqCountRow = db.prepare("SELECT COUNT(*) as cnt FROM faqs").get() as { cnt: number };
  if (faqCountRow.cnt === 0) {
    const insertFaq = db.prepare(`
      INSERT OR IGNORE INTO faqs (faq_id, application_type, question, answer, created_at)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const f of INITIAL_FAQS) {
      insertFaq.run(crypto.randomUUID(), f.application_type, f.question, f.answer, now);
    }
  }

  const quizCountRow = db.prepare("SELECT COUNT(*) as cnt FROM quiz_questions").get() as { cnt: number };
  if (quizCountRow.cnt === 0) {
    const insertQuiz = db.prepare(`
      INSERT OR IGNORE INTO quiz_questions (
        quiz_id, application_type, difficulty, question_type, prompt, context_data,
        options, correct_answer, accepted_answers, explanation, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const q of INITIAL_QUIZ_QUESTIONS) {
      insertQuiz.run(
        crypto.randomUUID(),
        q.application_type,
        q.difficulty,
        q.question_type,
        q.prompt,
        q.context_data ?? null,
        JSON.stringify(q.options ?? []),
        q.correct_answer,
        JSON.stringify(q.accepted_answers ?? []),
        q.explanation,
        now
      );
    }
  }

  const updCountRow = db.prepare("SELECT COUNT(*) as cnt FROM pending_updates").get() as { cnt: number };
  if (updCountRow.cnt === 0) {
    const insertUpd = db.prepare(`
      INSERT OR IGNORE INTO pending_updates (
        update_id, application_type, category, title, description, syntax, example,
        explanation, difficulty, supported_versions, source_url, source_name,
        change_type, status, detected_at, verified_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const u of INITIAL_PENDING_UPDATES) {
      insertUpd.run(
        crypto.randomUUID(),
        u.application_type,
        u.category,
        u.title,
        u.description,
        u.syntax ?? null,
        u.example ?? null,
        u.explanation ?? null,
        u.difficulty,
        u.supported_versions,
        u.source_url,
        u.source_name,
        u.change_type,
        "pending",
        now,
        null
      );
    }
  }
}

export function getDb(): DatabaseSync {
  if (!globalForDb.__officeGeniusDb) {
    const dbPath = getDbPath();
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    const db = new DatabaseSync(dbPath);
    initSchema(db);
    globalForDb.__officeGeniusDb = db;
  }
  if (!globalForDb.__officeGeniusSeeded) {
    seedDatabase(globalForDb.__officeGeniusDb);
    globalForDb.__officeGeniusSeeded = true;
  }
  return globalForDb.__officeGeniusDb;
}

export function parseJsonArray<T = string>(value: unknown): T[] {
  if (typeof value !== "string") return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function mapContentRow(row: Record<string, unknown>): OfficeContentItem {
  return {
    content_id: String(row.content_id),
    slug: String(row.slug),
    application_type: row.application_type as OfficeContentItem["application_type"],
    category: String(row.category),
    title: String(row.title),
    description: String(row.description),
    syntax: row.syntax ? String(row.syntax) : null,
    example: row.example ? String(row.example) : null,
    example_result: row.example_result ? String(row.example_result) : null,
    explanation: String(row.explanation),
    what_is_it: row.what_is_it ? String(row.what_is_it) : null,
    why_used: row.why_used ? String(row.why_used) : null,
    where_to_find: row.where_to_find ? String(row.where_to_find) : null,
    how_to_use: row.how_to_use ? String(row.how_to_use) : null,
    steps: parseJsonArray<string>(row.steps),
    common_mistakes: parseJsonArray<string>(row.common_mistakes),
    shortcuts: parseJsonArray<string>(row.shortcuts),
    related_items: parseJsonArray<string>(row.related_items),
    keywords: parseJsonArray<string>(row.keywords),
    difficulty: row.difficulty as OfficeContentItem["difficulty"],
    supported_versions: String(row.supported_versions),
    is_popular: Boolean(row.is_popular),
    is_recent: Boolean(row.is_recent),
    source_url: row.source_url ? String(row.source_url) : null,
    last_verified_at: row.last_verified_at ? String(row.last_verified_at) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export function mapTutorialRow(row: Record<string, unknown>): TutorialItem {
  return {
    tutorial_id: String(row.tutorial_id),
    slug: String(row.slug),
    title: String(row.title),
    application_type: row.application_type as TutorialItem["application_type"],
    category: String(row.category),
    summary: String(row.summary),
    steps: parseJsonArray<{ title: string; detail: string; tip?: string }>(row.steps),
    example: row.example ? String(row.example) : null,
    sample_data: row.sample_data ? String(row.sample_data) : null,
    estimated_minutes: Number(row.estimated_minutes),
    difficulty: row.difficulty as TutorialItem["difficulty"],
    is_recent: Boolean(row.is_recent),
    source_url: row.source_url ? String(row.source_url) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export function mapFaqRow(row: Record<string, unknown>): FaqItem {
  return {
    faq_id: String(row.faq_id),
    application_type: row.application_type as FaqItem["application_type"],
    question: String(row.question),
    answer: String(row.answer),
    created_at: String(row.created_at),
  };
}

export function mapQuizRow(row: Record<string, unknown>): QuizQuestion {
  return {
    quiz_id: String(row.quiz_id),
    application_type: row.application_type as QuizQuestion["application_type"],
    difficulty: row.difficulty as QuizQuestion["difficulty"],
    question_type: row.question_type as QuizQuestion["question_type"],
    prompt: String(row.prompt),
    context_data: row.context_data ? String(row.context_data) : null,
    options: parseJsonArray<string>(row.options),
    correct_answer: String(row.correct_answer),
    accepted_answers: parseJsonArray<string>(row.accepted_answers),
    explanation: String(row.explanation),
    created_at: String(row.created_at),
  };
}

export function mapPendingUpdateRow(row: Record<string, unknown>): PendingUpdateItem {
  return {
    update_id: String(row.update_id),
    application_type: row.application_type as PendingUpdateItem["application_type"],
    category: String(row.category),
    title: String(row.title),
    description: String(row.description),
    syntax: row.syntax ? String(row.syntax) : null,
    example: row.example ? String(row.example) : null,
    explanation: row.explanation ? String(row.explanation) : null,
    difficulty: row.difficulty as PendingUpdateItem["difficulty"],
    supported_versions: String(row.supported_versions),
    source_url: String(row.source_url),
    source_name: String(row.source_name),
    change_type: row.change_type as PendingUpdateItem["change_type"],
    status: row.status as PendingUpdateItem["status"],
    detected_at: String(row.detected_at),
    verified_at: row.verified_at ? String(row.verified_at) : null,
  };
}

export function mapQuestionRow(row: Record<string, unknown>): UserQuestionItem {
  let structured = null;
  if (typeof row.structured_response === "string") {
    try {
      structured = JSON.parse(row.structured_response);
    } catch {
      structured = null;
    }
  }
  return {
    question_id: String(row.question_id),
    owner_id: String(row.owner_id),
    user_id: row.user_id ? String(row.user_id) : null,
    mode: row.mode as UserQuestionItem["mode"],
    application_type: row.application_type as UserQuestionItem["application_type"],
    question: String(row.question),
    image_url: row.image_url ? String(row.image_url) : null,
    ai_response: String(row.ai_response),
    structured_response: structured,
    interaction_id: row.interaction_id ? String(row.interaction_id) : null,
    language: (row.language === "hi" ? "hi" : "en") as "en" | "hi",
    is_saved: Boolean(row.is_saved),
    created_at: String(row.created_at),
  };
}
