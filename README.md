# CareerBloom AI

> **Discover your potential. Engineer your future.**  
> An AI-powered Career Operating System built for **PromptWars x InTheLoop 2026** (ACE Engineering College), transforming career confusion into personalized, continuous, verifiable career guidance.

---

## 1. Problem Statement

Students across Class 10, Intermediate, undergraduate engineering, and final-year placement cycles face fragmented career advice, generic one-size-fits-all roadmaps, unverified opportunity links, unrealistic study schedules that collapse during college exams, and AI tools that fabricate skills or ATS scores.

**Chosen vertical:** AI-Powered Career OS — From career confusion to career clarity.

**Primary demo persona:** An undergraduate student balancing placement preparation, college exams, a limited weekly study budget, and free learning resources. Other education stages remain available as supported variations; the primary journey is discover → compare → plan → practise → review.

## 2. Solution Overview

**CareerBloom AI** unifies deterministic career engineering with server-side Gemini Flash (`gemini-flash-latest`) intelligence across **eight connected modules** and **seven signature innovations**:

- **Guest-first, cloud-sync optional workspace**: Immediate access with LocalStorage persistence for guests (so judges and learners can test the full CareerOS immediately), plus **Firebase Authentication** (Google Sign-In active, Email/Password registration + email verification + password reset, and GitHub OAuth) and **Cloud Firestore** real-time cross-device synchronization with explicit-consent Guest-to-Cloud migration and owner-scoped access controls.
- **Deterministic + AI Hybrid Architecture**: Compatibility scoring, weighted skill gaps, exam-aware rescheduling, recovery plans, deadline expiry checks, and resume keyword coverage run deterministically in TypeScript; Gemini enriches personalized explanations, project architecture, Google Search-grounded opportunities, mock interview evaluations, and trilingual mentoring, with seamless deterministic fallback during upstream demand spikes.
- **Accessible Desktop & Mobile Workspace**: Collapsible desktop sidebar (`w-64` ↔ `w-[76px]` with persisted state), contextual top header with profile avatar & Account Menu, responsive mobile drawer, contrast-focused styling in both **Ivory & Emerald** light mode and **Black & Champagne Gold** dark mode, interactive SVG charts, and `prefers-reduced-motion` support.

---

## 3. Implemented Features

### Eight CareerOS Building Blocks
1. **Discover Your Career**: Multi-stage onboarding (Class 10, Intermediate, Undergraduate, Final-Year), 6-dimension interest assessment, transparent weighted compatibility breakdown (`0.35 Interest + 0.30 Skill + 0.20 Budget/Time + 0.15 Stage`) reactive to skills, goals, budget, and study hours, top-3 tracks, side-by-side comparison, and explicit non-guarantee disclaimers.
2. **Adaptive Career GPS**: Prerequisite-ordered 7-day, 30-day, and 90-day schedules respecting weekly study hours and budget, with task completion, editing, rescheduling, and Gemini-assisted task personalization validated against user constraints.
3. **Learn & Upskill (Skill DNA)**: Role-to-skill matrix with 1×/2×/3× weights, beginner/intermediate/advanced tracking, free-learning filter synced to Zero-Budget mode, interactive diagnostic quizzes, and inline GitHub/evidence URL attachment on the Skill Evidence Passport.
4. **Build & Showcase (AI Project Lab)**: Difficulty-matched project blueprints (problem, solution, features, stack, architecture, milestones, testing checklist, deliverables), milestone tracking synced to skills, GitHub repository evidence links, Markdown export, and live `README.md` generation.
5. **Opportunity Radar**: Live Google Search grounding (`googleSearch` tool) with verified `groundingChunks` URLs, automatic filtering of confirmed expired deadlines, bookmark/status tracking synced directly into Job Readiness applications, and a clearly labeled Official Portals Directory fallback (SIH, AICTE, NPTEL, NSP, Devfolio, GSoC).
6. **Professional Identity Studio**: Local browser extraction for **PDF** (`pdfjs-dist`), **DOCX** (`jszip` XML parsing), and pasted text, explicit privacy consent gate prior to Gemini submission, deterministic keyword coverage against job descriptions, grounded bullet suggestions, LinkedIn headline/About drafts, and Markdown report export.
7. **Internship & Job Readiness**: Application pipeline (`saved`, `applied`, `shortlisted`, `interviewed`, `selected`, `rejected`) and AI Mock Interview Studio with role-based questions, rubric evaluation, strengths, improvement areas, sample answers, and persistent history.
8. **Personal AI Career Agent**: Workspace-connected Gemini companion in **English, Hindi (`हिंदी`), and Telugu (`తెలుగు`)** generating weekly action plans, Next Best Actions, persistent refresh-safe chat history, and review-and-approve plan change proposals.

### Seven Signature Innovations
- **Career Digital Twin**: Compares two career tracks interactively across weekly hours, starting skill headstart, exam buffers, and monthly budget with an interactive SVG readiness trajectory curve and explicit model assumptions.
- **Exam-Aware Planner**: Protects entered exam windows and a one-day buffer, schedules only sessions that fit the available time, and shifts unfinished tasks beyond exams when rebalancing. Completed work is preserved.
- **Career Recovery Mode**: Reschedules every unfinished task rather than discarding the backlog, compresses missed sessions toward 75% of their original duration, respects the current weekly cap and skips protected exam dates.
- **Skill Evidence Passport**: Separates **Self-Reported** (85% weight), **Assessed** (quiz-verified, 100% weight), and **Project-Demonstrated** (100% weight) evidence with inline URL verification and Markdown/JSON export.
- **Zero-Budget Journey**: Filters resources and roadmaps exclusively to free open-courseware (NPTEL, MDN, Kaggle, freeCodeCamp, Official Docs).
- **Explainable AI**: "Why This Recommendation" trace exposing profile factors, skill gaps, constraints, and assumptions.
- **Smart Priority Engine**: Deterministically ranks Next Best Actions by prerequisite weight, skill gap severity, deadline urgency, and time fit, featured prominently on the dashboard.

---

## 4. Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────┐
│ Browser Client (React 19 + TypeScript + Tailwind CSS v4 + Vite 8)       │
│                                                                         │
│  ┌────────────────┐  ┌──────────────────┐  ┌─────────────────────────┐  │
│  │ Persistence    │  │ Deterministic    │  │ Local Document Parsers  │  │
│  │ Adapter (Local │◄─┤ Engine (src/     │  │ PDF (pdfjs-dist)        │  │
│  │ Guest -> Auth) │  │ shared/engine.ts)│  │ DOCX (jszip XML)        │  │
│  └───────┬────────┘  └──────────────────┘  └───────────┬─────────────┘  │
│          │                                             │ Consent Gate   │
│          └──────────────────┬──────────────────────────┘                │
└─────────────────────────────┼───────────────────────────────────────────┘
                              │ HTTPS POST /api/ai/* (Zod-validated JSON)
                              ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ Node.js / Express Server (server.ts, Port 3000)                         │
│                                                                         │
│  ┌──────────────┐  ┌────────────────┐  ┌─────────────────────────────┐  │
│  │ Security     │  │ Rate Limiter   │  │ Gemini Client               │  │
│  │ Headers +    │─►│ (Sliding Win)  │─►│ @google/genai (Server-Only) │  │
│  │ 256kb Limit  │  │ + Zod Schemas  │  │ Model: gemini-flash-latest    │  │
│  └──────────────┘  └────────────────┘  │ 12s Timeout, Retry, Cache   │  │
│                                        │ + Google Search Grounding   │  │
└────────────────────────────────────────┴────────────────────────────────┘
```

---

## 5. Technology Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4 (Ivory & Emerald light mode + Black & Champagne Gold dark mode), Motion (`motion/react` with `reducedMotion="user"`), Lucide Icons, custom accessible SVG visualizations.
- **Authentication & Cloud Database**: Firebase Authentication (Client SDK) + Cloud Firestore (`onSnapshot` real-time sync, hardened `firestore.rules`, `firebase-blueprint.json`) + `firebase-admin` server ID token verification (`verifyIdToken`).
- **Backend**: Node.js v22, Express 4, `tsx`, Zod schema validation.
- **AI Integration**: `@google/genai` SDK (`gemini-flash-latest` / Gemini Flash) strictly on the server with structured JSON schemas (`responseSchema`), LRU response caching, request deduplication, and Google Search grounding (`tools: [{ googleSearch: {} }]`).
- **Document Parsing**: `pdfjs-dist` (local PDF extraction) and `jszip` + `DOMParser` (local DOCX `word/document.xml` extraction).
- **Testing & Linting**: Vitest 5, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`, ESLint + `@firebase/eslint-plugin-security-rules`.

---

## 6. Setup, Firebase Providers & Run Instructions

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Configure environment** (copy `.env.example` to `.env` for local development; never commit secrets):
   ```bash
   cp .env.example .env
   # Set GEMINI_API_KEY in your environment or AI Studio Secrets panel
   ```
3. **Firebase Authentication Provider Setup (Firebase Project: `inspirational-storm-6pz3c`)**:
   - **Google Sign-In**: Provisioned automatically by Firebase setup.
   - **Email/Password**: Open **Firebase Console → Authentication → Sign-in method → Email/Password** and toggle **Enable** (no external credentials required).
   - **Authorized Domains**: Ensure your preview/production hostnames (`ais-dev-*.run.app`, `ais-pre-*.run.app`) are listed under **Firebase Console → Authentication → Settings → Authorized domains**.
   - **GitHub OAuth** (disabled cleanly in UI until configured):
     1. Create a GitHub OAuth App with Authorization callback URL `https://inspirational-storm-6pz3c.firebaseapp.com/__/auth/handler`.
     2. Enable **GitHub** in Firebase Console → Authentication → Sign-in method with Client ID & Client Secret.
     3. Set `VITE_ENABLE_GITHUB_AUTH="true"` in `.env`.
   - **LinkedIn OpenID Connect (OIDC)** (disabled in this release; historical configuration below is for future development only):
     1. Create a LinkedIn Developer App with **"Sign In with LinkedIn using OpenID Connect"** enabled and Redirect URL `https://inspirational-storm-6pz3c.firebaseapp.com/__/auth/handler`.
     2. In Firebase Console → Authentication → Sign-in method → Add new provider → **OpenID Connect**, set Provider ID to `oidc.linkedin`, Issuer URL `https://www.linkedin.com/oauth`, plus your Client ID & Client Secret.
     3. Keep `VITE_ENABLE_LINKEDIN_OIDC="false"` for this release.
4. **Run in development mode** (Express + Vite middleware on port 3000):
   ```bash
   npm run dev
   ```
5. **Typecheck, test, lint security rules, and build for production**:
   ```bash
   npm run lint
   npm test
   npx eslint firestore.rules
   npm run build
   npm start
   ```

---

## 7. Security Measures

- **Server-Only API Keys & Firebase ID Token Verification**: `GEMINI_API_KEY` stays strictly in `src/server/geminiClient.ts`. Authenticated backend routes (`/api/auth/session`, `/api/auth/verify-sync`) require a valid Firebase ID token verified via `firebase-admin/auth` (`401`/`403` otherwise), while invalid/forged `Bearer` headers are also rejected (`401`) on `/api/ai/*`.
- **Strict Firestore Security Rules & Split PII**: Deployed `firestore.rules` enforces default-deny catch-all, owner-only `request.auth.uid == userId` + `email_verified == true`, `allow list: if false` against collection scraping, split PII (`/users/{userId}/private/account`), schema `hasOnly` allowlists preventing shadow fields, server timestamp checks (`request.time`), and `Master Gate` parent existence guards.
- **No Raw Resumes in Cloud Storage**: Uploaded PDF/DOCX resumes are parsed locally in the browser; server AI submission is blocked (`400`) unless `consent: true`, and `sanitizeWorkspaceForFirestore` + `firestore.rules` strictly exclude `lastResumeAnalysis` and `resumeText` from Cloud Firestore.
- **Zero Cross-Account Leakage**: Signing out immediately detaches `onSnapshot` listeners, cancels debounced writes, clears browser guest storage, and resets in-memory workspace state.
- **Prompt Injection, Rate Limiting & Safe URLs**: Untrusted text passes through `sanitizeUntrustedText` + `<untrusted_document>` fencing; Express enforces security headers, `256kb` payload limits, and sliding-window rate limiting (`429`); external URLs allow `http:` / `https:` only.

---

## 8. Testing & Actual Measured Results

Run the automated test suite:
```bash
npm test
```

### Reproducible verification

The [GitHub Actions quality workflow](https://github.com/Jaideep-Programmer/careerbloom-ai/actions) runs type checking, planner tests with measured native Node coverage, Firestore rules lint, regression tests, the production build and a high-severity dependency audit on `main`. Consult the run associated with the submitted commit for actual results; a test pass is not a coverage percentage or a complete security guarantee.

| Evaluation focus | Implementation and verification |
| --- | --- |
| Code quality | Typed request and response contracts, shared deterministic engine, server-side AI adapter; type checking |
| Security | Firebase token verification, owner-scoped rules, input limits, consent before resume analysis; API and rules tests, dependency audit |
| Efficiency | Bounded AI timeouts, cache and provider prerequisite cooldown; production build and failure classification tests |
| Testing | Planner constraints, API fallbacks, authentication, workspace journeys and invalid input regression tests |
| Accessibility | Semantic controls, keyboard focus, responsive layout, reduced motion and live announcements; UI tests and manual review |
| Problem alignment | Stage-aware discovery, skill-gap scoring, constrained roadmaps, exam protection, recovery and affordable milestone ranking; engine and API tests |

### Constraint guarantees and test boundaries

- New roadmaps never wrap to earlier dates or exceed the weekly time budget in each seven-day block anchored to the planning start. Protected exam dates receive no new tasks. If the horizon is too short, the planner produces fewer sessions instead of overbooking.
- Exam rebalance and recovery can extend beyond the original horizon. They preserve all completed and unfinished tasks, including overlapping or long exam windows. Historical completed work is not rewritten even if it predates a revised time limit.
- Production HTTP tests verify privacy (`Cache-Control: no-store`), security headers, JSON 404 responses, malformed JSON and oversized payload rejection.
- The native Node coverage report covers the offline agent planner, not the entire application. No unmeasured global coverage percentage is claimed.

### Assumptions and offline behavior

- Chosen vertical: AI-Powered Career OS, from career confusion to career clarity. The primary workflow is discovery, career selection, practical skill development and review; other education stages are supported.
- Compatibility and project impact are estimates based on reported interests, skills and constraints, not psychometric assessments or guarantees.
- Gemini enrichment is optional. The server can provide rule-based plans, rank saved unfinished project milestones by affordable skill-gap impact, and advise on recorded exam windows. Unrelated technical questions are explicitly marked unsupported in fallback mode rather than answered with invented advice.
- User approval is required before applying proposed workspace changes. Live opportunities and AI availability depend on external service limits.
- A passing CI run does not verify live Firebase OAuth, deployed Gemini connectivity, or full WCAG conformance. Those require separate manual verification.


---

## 9. Known Limitations

- **Firebase Console Domain Allowlist**: Google and GitHub OAuth and email/password are supported; LinkedIn OIDC is disabled in the current deployment. Add the actual deployed host to Firebase Authentication → Settings → Authorized domains.
- **Client-Side Guest Mode Storage**: Unauthenticated guest workspaces remain stored locally in browser `localStorage` until the student creates/signs into a verified account and explicitly accepts migration.
- **Live Opportunity Grounding & Upstream Demand**: Live Google Search grounding and Gemini enrichment depend on upstream API availability (`GEMINI_API_KEY`) and gracefully fall back to deterministic calculations and the Official Portals Directory.
- **Scanned Image PDFs**: Browser PDF extraction reads embedded text streams; image-only scanned PDFs prompt the student to paste text directly.
- **Exploratory Metrics**: Career compatibility percentages and Digital Twin timelines are transparent heuristic calculations—not psychometric tests or employment guarantees.

---

## 10. Cloud Run Deployment Guidance

1. Build the frontend assets: `npm run build`
2. Configure environment variables in Cloud Run (`GEMINI_API_KEY`, `NODE_ENV=production`, optional `RATE_LIMIT_MAX`, `RATE_LIMIT_WINDOW_MS`; Cloud Run injects `PORT`).
3. Start command: `npm start` (`tsx server.ts --production` on `0.0.0.0:$PORT`).
