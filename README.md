# OFFICEGENIUS AI
### Learn Office. Solve Anything. Work Smarter.

An all-in-one, AI-powered learning, smart search, screenshot problem-solving, and practice platform for **Microsoft Excel**, **Microsoft Word**, and **Microsoft PowerPoint** — designed for beginners, students, teachers, office staff, and advanced professionals.

---

## ✨ Key Features

- **Main Dashboard & Global Smart Search**: Search across Excel, Word, PowerPoint, tutorials, and FAQs simultaneously using exact names, keywords, or natural-language prompts (e.g., *"Find total salary"*, *"Find employee salary using ID"*, *"Fix #VALUE! error"*). Includes live autocomplete and intent hints.
- **Microsoft Excel Module (`109+` verified entries)**:
  - **Mathematical (21)**: SUM, SUMIF, SUMIFS, AVERAGE, AVERAGEIF, COUNT, COUNTA, COUNTIF, COUNTIFS, MAX, MIN, ROUND, ROUNDUP, ROUNDDOWN, PRODUCT, SUBTOTAL, ABS, MOD, INT, CEILING, FLOOR
  - **Logical (9)**: IF, IFS, AND, OR, NOT, IFERROR, IFNA, SWITCH, XOR
  - **Lookup (12)**: VLOOKUP, HLOOKUP, XLOOKUP, INDEX, MATCH, XMATCH, CHOOSE, FILTER, SORT, SORTBY, UNIQUE, TRANSPOSE
  - **Text (17)**: LEFT, RIGHT, MID, LEN, TRIM, CONCAT, CONCATENATE, TEXTJOIN, UPPER, LOWER, PROPER, FIND, SEARCH, SUBSTITUTE, REPLACE, TEXT, VALUE
  - **Date & Time (10)**: TODAY, NOW, DATE, DAY, MONTH, YEAR, DATEDIF, NETWORKDAYS, WORKDAY, EOMONTH
  - **Financial (7)**: PMT, PV, FV, RATE, NPER, NPV, IRR
  - **Statistical (10)**: MEDIAN, MODE, STDEV, VAR, RANK, LARGE, SMALL, PERCENTILE, QUARTILE, CORREL
  - **Features & Tools (17)**: Pivot Tables, Charts, Conditional Formatting, Data Validation, Data Sorting and Filtering, Flash Fill, Remove Duplicates, Text to Columns, Power Query, Power Pivot, Named Ranges, What-If Analysis, Goal Seek, Data Tables, Macros and VBA, Dynamic Arrays, Excel Tables
  - **Modern M365 Additions**: TEXTSPLIT, TEXTBEFORE, TEXTAFTER, VSTACK, HSTACK, GROUPBY
- **Microsoft Word Module (`32` complete guides)**: Page Layout, Margins, Orientation, Page Size, Columns, Page Breaks, Section Breaks, Headers & Footers, Page Numbering, Styles, Themes, Table of Contents, Footnotes & Endnotes, Citations & Bibliography, Mail Merge, Track Changes, Comments, Find & Replace, Spelling & Grammar, Word Count, Tables, Images & Shapes, SmartArt, Hyperlinks, Bookmarks, Cross References, Watermarks, Page Borders, Document Protection, Templates, Keyboard Shortcuts, Advanced Formatting — every entry explains **What, Why, Where, How, Steps, Example, Common Mistakes, and Shortcuts**.
- **Microsoft PowerPoint Module (`25` complete guides)**: Creating Presentations, Slide Layouts, Themes & Templates, Slide Master, Animations, Transitions, Morph Transition, SmartArt, Charts & Graphs, Tables, Images & Videos, Audio Integration, Hyperlinks, Action Buttons, Presenter View, Slide Show Settings, Notes & Comments, Rehearse Timings, Recording Presentations, Exporting to PDF, Exporting to Video, Design Ideas, 3D Models, PowerPoint Shortcuts, Advanced Presentation Techniques.
- **AI Photo Problem Solver (`/solver`)**: Upload screenshots or photos of Excel errors, Word formatting problems, or PowerPoint dialogs. Validates MIME & magic bytes, stores securely server-side, analyzes via **Gemini Vision OCR (`@google/genai` + `gemini-helium`)**, and returns a structured 7-part diagnosis (Problem, Reason, Solution, Steps, Formula/Method, Practical Example, Prevention) with follow-up Q&A.
- **AI Personal Office Tutor (`/tutor`)**: Conversational multi-turn assistant supporting **simple English & Hindi/Hinglish** with formulas, sample datasets, alternative solutions, and safe Markdown rendering.
- **Practice & Learning System (`/practice`)**: Daily Learning Challenge, Beginner/Intermediate/Advanced filters, Multiple-Choice Quizzes, and live **Formula-Writing Challenges** with normalized formula grading and score tracking.
- **Personal Library (`/library`)**: Bookmarks, custom Collections, saved AI Solutions, Recently Viewed, and Search History — works seamlessly for both Guests and signed-in users.
- **Automatic Content Updates & CMS (`/updates`)**: Tracks official Microsoft documentation sources, deduplicates candidates in a `pending_updates` queue for human validation before publishing, and provides full Add / Delete CMS management for `office_content`.
- **Security & Auth (`/auth`)**: Guest-first access, free account registration, email login (salted `scrypt` password hashing + HMAC-SHA256 signed HTTP-only cookies), password recovery & reset token flow, sliding-window rate limiting, upload magic-byte verification, path-traversal protection, and security headers.

---

## 🛠 Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js (App Router), React 19, TypeScript, Tailwind CSS v4, Framer Motion, Lucide React |
| Backend | Next.js Route Handlers (REST API), Zod input validation |
| Local Database (Out-of-the-box) | Built-in Node.js SQLite (`node:sqlite` `DatabaseSync`) at `data/officegenius.db` (auto-initialized & auto-seeded) |
| Production Cloud Database | PostgreSQL / Supabase schema included at `supabase/schema.sql` with RLS & full-text search indexes |
| AI Vision & Tutor | Official `@google/genai` SDK (server-side only) using `gemini-helium` |
| File Uploads | Validated disk storage (`data/uploads/`) served via `/api/uploads/[filename]` (swap for Supabase Storage in cloud deployments) |

---

## 🚀 Quick Start (Local Development)

### Prerequisites
- **Node.js >= 22.5** (tested on Node `26.x` — uses built-in `node:sqlite` with zero C++ native compile steps!)

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
```bash
cp .env.example .env.local
```
Set your Gemini API key inside `.env.local` (server-side only — never use `NEXT_PUBLIC_`):
```env
GEMINI_API_KEY=your_actual_gemini_api_key
GEMINI_MODEL=gemini-helium
SESSION_SECRET=a_long_random_hex_string_at_least_32_chars
```
> **Note**: Without `GEMINI_API_KEY`, the entire app still works! Smart Search, Excel/Word/PowerPoint modules, Tutorials, Practice Quizzes, Formula Grading, Library, Collections, Auth, and Updates CMS all run locally against SQLite. The AI Tutor transparently shows verified local knowledge-base matches, and the Photo Solver validates/stores your screenshot and prompts you to add `GEMINI_API_KEY` for live OCR vision diagnosis.

### 3. Run the development server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000). The SQLite database (`data/officegenius.db`) initializes and seeds automatically on first request!

### 4. Production build & run
```bash
npm run typecheck
npm run build
npm run start
```

---

## 🗄 Database Setup (PostgreSQL / Supabase Production)

For scalable multi-instance cloud deployments:
1. Create a Supabase project (or managed PostgreSQL instance).
2. Execute [`supabase/schema.sql`](./supabase/schema.sql) inside the Supabase SQL Editor.
3. Configure `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `DATABASE_URL` in your hosting environment.
4. Enable **Google OAuth** under *Supabase Dashboard → Authentication → Providers → Google*.
5. Create a private Storage bucket named `officegenius-uploads` for screenshot uploads.

---

## 📁 Folder Structure

```
officegenius-ai/
├── .env.example
├── next.config.ts
├── supabase/
│   └── schema.sql               # Production PostgreSQL / Supabase schema + RLS
└── src/
    ├── lib/
    │   ├── types.ts             # Shared TypeScript interfaces
    │   ├── db.ts                # SQLite (node:sqlite) schema + auto-seeding + row mappers
    │   ├── auth.ts              # scrypt hashing, HMAC cookies, guest scope, reset tokens
    │   ├── security.ts          # Rate limiter, magic-byte image validation, formula grader
    │   ├── search.ts            # Smart NL intent search + autocomplete engine
    │   ├── ai.ts                # Server-side @google/genai (gemini-helium) Tutor & Vision Solver
    │   └── seed-data/
    │       ├── excel.ts         # 109+ verified Excel formulas, tools & recent M365 functions
    │       ├── word.ts          # 32 complete Word feature guides (8-part structure)
    │       ├── powerpoint.ts    # 25 complete PowerPoint feature guides
    │       └── extras.ts        # Tutorials, FAQs, Quizzes, Formula Challenges, Pending Updates
    ├── components/
    │   ├── ThemeProvider.tsx    # Light/Dark theme + Auth + Bookmarks + Toast context
    │   ├── AppShell.tsx         # Futuristic responsive navbar, drawer & footer
    │   ├── GlobalSearch.tsx     # Smart search bar with autocomplete & intent hints
    │   ├── ContentDetailModal.tsx # 8-part rich formula/feature modal with Copy & Collections
    │   ├── OfficeModulePage.tsx # Reusable Excel/Word/PowerPoint module explorer
    │   └── MarkdownText.tsx     # XSS-safe Markdown renderer (tables, lists, code)
    └── app/
        ├── page.tsx             # Main Dashboard
        ├── excel/page.tsx       # Excel Module
        ├── word/page.tsx        # Word Module
        ├── powerpoint/page.tsx  # PowerPoint Module
        ├── solver/page.tsx      # AI Photo Problem Solver
        ├── tutor/page.tsx       # AI Personal Office Tutor (EN & Hindi)
        ├── practice/page.tsx    # Daily Challenge, Quizzes & Formula Challenges
        ├── library/page.tsx     # Bookmarks, Collections, Saved AI, History
        ├── updates/page.tsx     # Auto Content Updates Monitor & CMS
        ├── auth/page.tsx        # Sign In, Register, Forgot/Reset Password
        └── api/                 # Full RESTful backend API routes
            ├── health/route.ts
            ├── search/route.ts
            ├── content/         # GET/POST/PATCH/DELETE CRUD
            ├── tutorials/route.ts
            ├── faqs/route.ts
            ├── ai/tutor/route.ts
            ├── ai/solve-image/route.ts
            ├── uploads/[filename]/route.ts
            ├── practice/route.ts
            ├── library/route.ts
            ├── updates/         # GET queue, POST live check, PATCH approve/reject
            └── auth/            # me, register, login, logout, forgot-password, reset-password
```

---

## 🔒 Security Checklist Implemented

- Server-side only `GEMINI_API_KEY` (never exposed to browser bundle)
- Input validation on every API route via `zod`
- Parameterized SQL queries throughout (zero SQL injection)
- Password hashing using per-user salted `crypto.scryptSync` + timing-safe comparison
- HMAC-SHA256 signed HTTP-only, `SameSite=Lax` session cookies
- Image upload verification: MIME allow-list, size limit (`MAX_UPLOAD_BYTES`), binary magic-byte header validation, randomized filenames, strict regex check + path traversal guard on `/api/uploads/[filename]`
- Sliding-window API rate limiting on search, AI, auth, content writes, and update checks
- Security HTTP headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`)
- XSS-safe React Markdown rendering (no `dangerouslySetInnerHTML`)

---

## ☁ Deployment Guide

### Vercel (Recommended)
1. Push this project to GitHub.
2. Import the repository in [Vercel](https://vercel.com).
3. Add environment variables (`GEMINI_API_KEY`, `SESSION_SECRET`, and for serverless persistence swap SQLite for Supabase/PostgreSQL via `supabase/schema.sql`).
4. Deploy!

> **Important for Serverless Hosting**: Vercel's ephemeral filesystem resets local SQLite files between cold starts. Use the included `supabase/schema.sql` with PostgreSQL/Supabase for persistent production hosting, or deploy the container as-is with a persistent volume (e.g., Railway / Fly.io / Render / VPS).
