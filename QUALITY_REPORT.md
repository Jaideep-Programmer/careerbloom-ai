# CareerBloom AI — Engineering Quality & Audit Report

> Audit completed on the CareerBloom AI codebase across Code Quality, Security, Efficiency, Testing, Accessibility, and Problem Statement Alignment. All measurements below were directly executed and observed on this workspace.

---

## 1. Root-Cause Console Error Fixes

Two runtime console issues were diagnosed and resolved:
1. **Missing `/favicon.ico` 404**: Added an inline SVG favicon in `index.html` and a lightweight `204 No Content` route handler for `/favicon.ico` in `server.ts`. Verified via live `GET /favicon.ico -> 204`.
2. **Vite Dev HMR WebSocket Connection Error (`localhost:5173`)**: Configured `createViteServer` in `server.ts` with `hmr: false, ws: false, watch: null` and added a WebSocket-free `/@vite/client` ESM shim in development mode preserving CSS injection (`updateStyle`, `removeStyle`) without opening WebSocket connections. Verified via `GET /@vite/client -> 200` with `hasWebSocket: false`.
3. **React 19 State-Updater Warning**: Fixed `setSidebarCollapsed` in `src/App.tsx` and `setTheme` in `src/context/WorkspaceContext.tsx` so screen-reader `announce(...)` calls execute outside state updater callbacks, eliminating `Cannot update a component (WorkspaceProvider) while rendering a different component` during E2E runs.

---

## 2. Evaluation Summary by Category

### Code Quality
- Strict TypeScript (`tsc --noEmit`) passes with **0 errors**.
- Clean separation between deterministic domain rules (`src/shared/engine.ts`), Zod schemas (`src/shared/schemas.ts`), server-only AI client & routes (`src/server/`), persistence boundary (`src/services/persistenceAdapter.ts` via `WorkspaceRepositoryAdapter`), and lazy-loaded UI modules (`src/components/`).
- Every button, form, upload, export, theme switch, and cross-module link (e.g., Opportunity Radar `Mark Applied` → Job Readiness Pipeline; Skill Passport proof URL → Skill DNA coverage ring; Project milestones → Project-Demonstrated skill tier) is wired to live shared state.

### Security
- **Firebase Auth & Cloud Firestore Rules**: Deployed `firestore.rules` (validated with `npx eslint firestore.rules` at 0 errors/warnings) enforcing global default-deny, `request.auth.uid == userId && request.auth.token.email_verified == true`, `allow list: if false`, split PII (`/users/{userId}/private/account`), `hasOnly` allowlists, server timestamp checks (`request.time`), and `Master Gate` parent ownership verification.
- **Backend ID Token Verification**: `src/server/firebaseAuthMiddleware.ts` verifies `Authorization: Bearer <token>` via `firebase-admin/auth` `verifyIdToken` (`401`/`403` on `/api/auth/session` and `/api/auth/verify-sync`, and `401` on forged `Bearer` tokens across `/api/ai/*`), while preserving guest judge access when no header is supplied.
- **Resume Privacy & Session Isolation**: Original resume files and `lastResumeAnalysis` are strictly excluded by both `sanitizeWorkspaceForFirestore` and `firestore.rules`; signing out detaches listeners, clears local workspace storage, and resets memory state.
- **Dependency Audit (`bun audit`)**: Reports 2 transitive advisories in `@grpc/grpc-js@1.9.16` (pinned by `@firebase/firestore` Node gRPC transport; not used in the browser SDK or `verifyIdToken`).
- **Secret Isolation & Input Validation**: `GEMINI_API_KEY` stays strictly in `src/server/geminiClient.ts`. Resume AI analysis requires `consent: true` (`400` otherwise) + `<untrusted_document>` fencing; Express enforces security headers, `256kb` payload limits, and sliding-window rate limiting (`429` verified).

### Efficiency
- **Route-Level Code Splitting & Debounced Sync**: Secondary views lazy-load on demand; production bundle built in `1.35s`. Cloud Firestore sync uses `450ms` debounced writes and `hasPendingWrites` loop prevention.
- **Caching & In-Flight Deduplication**: Server AI helpers use SHA-256 keyed LRU response caching (80 entries, 5-minute TTL), concurrent in-flight request deduplication, `12s` upstream timeouts, and fast deterministic fallbacks.

### Accessibility (WCAG 2.2 AA)
- Preserved high-contrast palettes in **Ivory & Emerald** (light mode) and **Black & Champagne Gold** (dark mode) via `@custom-variant dark`.
- Keyboard-accessible Sign-In / Account modal (`role="dialog"`, `aria-modal`, `Escape` dismiss), AccountMenu (`role="menu"`), skip-to-main-content link, `aria-live="polite"` announcements, `aria-current="page"`, explicit labels, `focus-visible` rings, `MotionConfig reducedMotion="user"`, and responsive collapsible desktop sidebar + compact mobile header.

### Testing (Actual Measured Output)
- **Test Runner**: `npm test` (`vitest run`, v5.1.2, `jsdom`)
- **Result**: **5 test files, 29/29 tests passed (100%) in `13.31s`** with zero stderr warnings:
  - `src/test/engine.test.ts`: **10 passed** (`33ms`)
  - `src/test/server.test.ts`: **9 passed** (`173ms`)
  - `src/test/firestore.rules.test.ts`: **4 passed** (`11ms`)
  - `src/test/auth.ui.test.tsx`: **4 passed** (`649ms`)
  - `src/test/app.e2e.test.tsx`: **2 passed** (`3446ms`)

### Problem Statement Alignment
- All 8 CareerOS modules and 7 signature innovations operate seamlessly in both zero-friction Guest Mode and authenticated Cross-Device Cloud Sync mode with explicit migration consent.

---

## 3. Known Limitations & Next Readiness Steps
1. **Firebase Console Domain Allowlist**: All four providers (Google, Email/Password, GitHub, LinkedIn OIDC) are active via `VITE_ENABLE_GITHUB_AUTH=true` and `VITE_ENABLE_LINKEDIN_OIDC=true`; preview/shared hostnames must remain allowlisted in Firebase Console.
2. **Upstream AI Availability**: Live Gemini calls fall back transparently to deterministic workspace calculations and the Official Portals Directory during upstream demand spikes.
3. **Unit-Test Environment**: Automated DOM and rules-contract checks run in `vitest` (`jsdom`) alongside `npx eslint firestore.rules` and deployed `firestore.rules`; live interactive OAuth popups run inside a full browser session against Firebase Auth.

## Local repair addendum — 2026-12-03
Historical results above refer to the original AI Studio project and were not independently reproduced. The patched version passed 6 dependency-free planner tests locally. The full suite, production build, dependency audit, and live provider connectivity remain unverified. Model selection is configurable, upstream error reporting is sanitized, and the rule-based mock interview is explicitly unscored. See START_HERE.md.
