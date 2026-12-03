# CareerBloom AI — local repair and verification

This is a patched copy of the AI Studio export, not a new project. The Firebase project, design, modules and existing data model are retained. LinkedIn sign-in remains disabled.

## Windows / Antigravity
1. Extract the ZIP into a new folder and open that folder in Antigravity.
2. Install Node.js 22.16+ (use a supported newer Node LTS if required by the exported dependencies). Open the terminal in the project folder, run `npm install`.
3. Copy `.env.example` to `.env` (`Copy-Item .env.example .env` in PowerShell). Replace the placeholder GEMINI_API_KEY with a real Gemini API key from https://aistudio.google.com/apikey. Do not commit or share .env. The AI Studio managed secret is not included in the export. Leave `GEMINI_MODEL=gemini-flash-latest` unless your API project requires another supported model.
4. Run `npm run check:gemini` (one real API request). It reports a safe error category or success without printing the key. A free-tier key is sufficient only if the chosen model is available and quota remains. No billing change has been made.
5. Run `npm run dev` and open http://localhost:3000. Test as guest first. If local OAuth is needed, add localhost to Firebase authorized domains; production deployment requires its own authorized hostname and compatible Firebase configuration.
6. Run `npm run test:planner`, `npm test`, `npm run lint`, `npm run build`, and `npm start`. In production the server reads PORT and serves dist plus API routes; don't deploy only the static dist directory.
7. Verify actual Gemini responses in Career Agent, roadmap, resume, and mock interview. Test the exact 7-day/one-hour/day/zero-budget prompt. Check real sign-in and cloud sync. Review security dependencies before public release.

## Verified here
Six dependency-free Node planner tests passed. The source of the incorrect fallback was confirmed by inspection. Full Vitest suite, dependency audit, frontend build and live Gemini/Firebase requests were NOT run here because npm network access and live credentials were unavailable. The previous AI Studio quality report is historical, not certification of this repaired version. The fallback understands common English time expressions and caps plan horizons at 14 days; it is not a replacement for a general multilingual LLM. Interview fallback provides practice feedback, not a verified technical score. No hackathon score or ranking is guaranteed.

Do not push or publish until approved. Check `git status` and confirm .env is ignored before pushing.
