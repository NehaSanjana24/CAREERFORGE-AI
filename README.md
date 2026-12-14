# CAREERFORGE AI

**AI-Powered Resume Analyzer, Skill-Gap Diagnostic & Personalized Career Roadmap Builder**

- **Live App (Shared URL):** https://ais-pre-by33bp6m4ixyurnm7tmyu5-678567515781.asia-southeast1.run.app
- **Development Preview URL:** https://ais-dev-by33bp6m4ixyurnm7tmyu5-678567515781.asia-southeast1.run.app

---

## Overview

**CAREERFORGE AI** is a full-stack multi-agent career intelligence platform that analyzes a candidate's resume (PDF/DOCX) and career profile to produce a validated, actionable career strategy. Five specialized AI agents plus a Resume Intelligence Engine execute in coordinated stages and stream real-time progress to an interactive workspace.

## Multi-Agent Architecture

1. **Resume Intelligence Engine** — Extracts structured resume data from PDF and DOCX files, audits strengths and missing details, and evaluates ATS alignment without inventing credentials.
2. **Agent 1: Skill Gap Analysis Agent** — Classifies skills into *Strong*, *Intermediate*, *Beginner*, and *Missing*, computes weighted readiness and gap percentages, and explains the scoring methodology.
3. **Agent 2: Career Path Agent** — Recommends ranked career paths with compatibility scores, learning difficulty, qualitative job-market relevance, growth trajectories, and preparation estimates.
4. **Agent 3: Roadmap Generation Agent** — Builds a structured 6-phase curriculum (*Foundation Building*, *Core Technical Skills*, *Advanced Skills*, *Practical Projects*, *Resume & Portfolio Development*, and *Interview Preparation & Job Readiness*) plus weekly sprint plans calibrated to user-selectable timelines (`30 days`, `60 days`, `90 days`, `6 months`, or `12 months`).
5. **Agent 4: Resource Recommendation Agent** — Curates resources across 9 categories using Google Search grounding with a verified official-documentation allowlist fallback so URLs are never fabricated.
6. **Agent 5: Coordinator Agent** — Audits cross-agent outputs for consistency against the candidate's actual background and daily hour budget, resolves conflicts, prioritizes skill gaps, and synthesizes immediate next steps.

## Key Features

- **Resume Upload & Review:** Upload PDF or DOCX resumes (or enter profile details manually) and review/edit extracted fields before running the multi-agent pipeline.
- **Live Pipeline Tracking:** Real-time Server-Sent Events (SSE) progress tracking across every agent stage.
- **7-Tab Career Intelligence Dashboard:** Overview, Resume Intelligence, Skill Gap Matrix, Career Explorer (switch paths and regenerate plans on demand), Personalized Roadmap, Resource Library (with bookmarks & category filters), and a context-aware AI Career Assistant.
- **Progress Persistence & Exports:** Interactive skill, milestone, and weekly task checklists persisted in PostgreSQL, plus PDF executive report and Markdown roadmap exports.
- **Authentication:** Google Sign-In via Firebase Authentication and email/password authentication.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Recharts, Lucide Icons, Motion, jsPDF
- **Backend:** Express (`server.ts` via `tsx`), Multer, `unpdf` (PDF extraction), `mammoth` (DOCX extraction)
- **AI SDK:** `@google/genai` (server-side Gemini integration with resilient model fallback, retry backoff, and Google Search grounding)
- **Database & Auth:** Cloud SQL (PostgreSQL) with Drizzle ORM, Firebase Auth / Firebase Admin

## Project Structure

```text
├── server.ts                  # Express API server, SSE orchestration & Vite integration
├── index.html                 # HTML entry point & metadata
├── src/
│   ├── App.tsx                # Client routing & auth provider
│   ├── components/            # Pipeline runner & 7 dashboard tabs
│   ├── context/               # Authentication state context
│   ├── db/                    # Drizzle ORM schema, config & PostgreSQL repository
│   ├── lib/                   # Firebase client & Firebase Admin setup
│   ├── middleware/            # Server auth verification middleware
│   ├── pages/                 # Landing, Auth, Onboarding & Dashboard pages
│   ├── services/              # Gemini client, resume parser & multi-agent orchestrator
│   ├── types/                 # Shared TypeScript domain interfaces
│   └── utils/                 # SSE stream client & PDF/Markdown export utilities
```

## Local Development & Scripts

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables (see `.env.example`):
   - `GEMINI_API_KEY` — Gemini API key used server-side
   - `APP_URL` — Application host URL
   - PostgreSQL connection variables (`SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`) for Cloud SQL / Postgres
3. Available npm scripts:
   - `npm run dev` — Start the full-stack development server on port `3000`
   - `npm run build` — Build the Vite frontend into `dist/`
   - `npm run start` — Start the production server (`tsx server.ts`)
   - `npm run lint` — Type-check the codebase (`tsc --noEmit`)
