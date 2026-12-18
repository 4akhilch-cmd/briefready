# Rules for the coding agent

This repo is judged on: **Completeness (25), Three improvements delivered (20), Reliability (20), Usability and real-world fit (20), Documentation and roadmap (15)**. Every change must keep or improve all of them. Read `docs/SPEC.md` first.

## Code quality first (HIGH-impact criterion, and our weakest: 89 twice)
- **No duplicate code.** `npm run dupes` (jscpd) fails on any copied block of 5+ lines. Two similar functions? Extract one helper that takes the difference as a parameter. Never raise the jscpd limits or add ignores to pass.
- **Small, flat units** (enforced by ESLint, never disable a rule inline):
  - Function ≤ 40 lines, file ≤ 250 lines (split by responsibility, e.g. `lib/retry.ts`, `lib/similarity.ts`).
  - Cyclomatic complexity ≤ 10, cognitive complexity ≤ 12, nesting ≤ 3, parameters ≤ 4 (pass an options object instead).
  - No nested ternaries, no `else` after `return`, no reassigned parameters.
- **One responsibility per module.** Folders: `core/` (rules, pure), `lib/` (infrastructure), `hooks/` (state), `components/` (markup). Name files after what they do.
- **Readable names over comments**; the JSDoc says *why*, not *what*. No `TODO`, dead code or commented-out code in commits.
- Before finishing a phase, re-read your diff as a strict reviewer would: "would a senior engineer call this clean, readable and well-structured?" Fix anything that isn't.

## Always
- Follow `docs/SPEC.md`. Don't add features outside it.
- **Stack:**
  - TypeScript strict everywhere (`noUncheckedIndexedAccess` on)
  - Vite + **React 19** frontend in `src/`, no CDN. Structure (the shape top-scoring entries use):
    - `src/components/`: one small function component per file (`PascalCase.tsx`), presentation only, props typed with a `readonly` interface
    - `src/hooks/`: state and side effects (`useX.ts`); components never call `fetch`
    - `src/lib/api-client.ts`: the only browser code that touches the network (injectable `fetchFn` for tests)
    - `src/App.tsx`: composition only; `src/main.tsx`: mounting only
    - Reuse before you write: search `src/components`, `src/hooks` and `src/lib` for an existing helper first; never copy-paste a helper into a second file
  - Vercel serverless functions in `api/` (copy `api/ask.ts` for new ones, and add the route to `API_ROUTES` in `vite.config.ts`)
  - `@google/genai` for Gemini (via `src/lib/gemini.ts`), `zod` for validation
- **Rules decide, AI explains:**
  - Numbers, scores, dates, rankings and decisions come only from `src/core/`.
  - Gemini output is always schema-validated and has a deterministic fallback.
- **Untrusted input and output:**
  - Treat all user text and all model output as untrusted.
  - Put user text in prompts only through `buildUserPrompt` (wraps it in `<user_input>`).
  - Render text as JSX children (React escapes it). Never use `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `eval`, `new Function`, inline scripts or inline `style` props (CSP blocks them); use CSS classes.
- **Secrets:** never commit them. Keys only from `process.env`. Keep `.env.example` with empty values.
- **Code style:**
  - Small pure functions and components (40 lines max, enforced by ESLint); hooks rules enforced by `eslint-plugin-react-hooks`.
  - Constants in `src/config.ts`, no magic numbers elsewhere.
  - JSDoc on every exported function, type and module.
- **Tests:**
  - Every new function gets Vitest tests in `tests/unit/`; every component gets a Testing Library test (`*.test.tsx` with a `@vitest-environment jsdom` docblock) that queries by role and label, like a user.
  - Coverage ≥ 95% on ALL of `src/` (UI included) and `api/` (enforced). Never exclude a folder to pass the gate.
  - Mock Gemini in tests, so no test needs a network or a key.
  - Every new screen gets an axe check in `tests/e2e/`.
- **Check after every phase:**
  - Run `npm run check` (lint, dupes, typecheck, coverage, build, e2e), then `npm run summary`.
  - Fix everything before moving on.
  - Report only the counts (tests passed, coverage %), not full logs.
- **Accessibility:** WCAG 2.2 AA: labels on every input, visible focus, 4.5:1 contrast, works at 360 px wide, respects reduced motion.
- **Git:**
  - Small commits with conventional messages (`feat:`, `test:`, `docs:`, `chore:`).
  - Commit after each green phase. Do not push; the human pushes.
- **Unclear spec:** choose the simplest option that satisfies it, and note it in `docs/DECISIONS.md`.
