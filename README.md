# BriefReady

Turn a vague project request into an evidence-backed brief, where nothing appears as a fact unless the client's own words prove it.

**Live demo:** https://briefready-delta-dusky.vercel.app (no login)

![Screenshot](docs/screenshot.png)

## The problem

Freelancers and small teams get project requests by chat or email that leave out pages, features, content, deadline or the definition of done. Builders guess, clients picture something else, and the mismatch shows up after the work is built. A generic AI chatbot makes this worse: asked to "write a brief", it invents page counts, features and timelines and presents them as agreed scope.

## What it does (Round 2: all working)

1. **Paste a request** (or try one of 3 samples). Nothing is stored on a server; your last review stays only in this browser (Resume / Clear).
2. **Original request, side by side.** The client's words are shown unchanged; "Show in request" highlights the exact quote behind any item.
3. **Four labels.** Confirmed (quoted), Unclear (vague or tentative), Missing (never mentioned), Not wanted ("no login").
4. **"AI assumptions caught" log.** Every AI item that was dropped (quote not in the request) or changed (vague / negated / hedged) is listed with the reason, under an audit line (proposed / kept / changed / dropped).
5. **Fixed checklist.** 10 decisions for web/app work, 7 for anything else, including **Revisions & changes** (the #1 cause of scope creep) (auto-detected). Missing items come from the checklist, never from the AI.
6. **Edit everything.** Change text or labels, delete items. Upgrading an item to Confirmed requires a note and shows as `[User-noted]`. One-step **Undo** for any edit or delete.
7. **Draft brief.** Confirmed-only, with a deliverables checklist and every open decision as "To be confirmed". Editable, one-click copy, **Download .txt**.
8. **Client questions.** Ranked by rework risk, top 6 ticked, editable, one-click copy. Tentative items ("maybe a blog") get a "first version or later?" question.
9. **Never breaks in judging.** If Gemini is unavailable or rate-limited, keyword rules produce the review (with a notice), and the same checks still apply.

## How it works: the AI proposes, code decides

```
Browser ──POST /api/review──▶ Gemini (JSON schema) → proposals {decision, label, value, quote}
   │                              └─ on 429 / timeout / bad JSON → keyword-rule proposals
   ▼
src/core (pure TypeScript, runs in the browser, fully unit-tested)
  A. quote check      quote must exist in the request (case/space/punctuation-tolerant) → else dropped + logged
  B. vague-word check value made only of vague words ("modern", "ASAP") → Unclear + logged
  C. negation/hedge   "no / not / without" → Not wanted; "maybe / if possible" → Unclear
  checklist           decisions with no verified item → Missing ("To be confirmed")
  questions, brief    ranking, settled count, Confirmed-only brief
```

The model never decides a final label. Prompt-only "please don't hallucinate" is not trusted; every claim is checked against the client's text.

## Evidence

- **20-request fixture suite** (`tests/fixtures/requests.ts`, synthetic test inputs): web, non-web, negation, hedges, Hinglish, prompt injection, near-empty, long requests. Result: **0 Confirmed items without a matching quote**; rules-only mode gets every expected label right.
- **Adversarial AI test:** invented quotes on all 20 requests are dropped 100% of the time.
- `npm run check`: ESLint (strict, 40-line functions, complexity caps), no duplicate code, typecheck, 89 unit tests at ≥ 99% coverage, build, Playwright end-to-end journey with axe accessibility checks at desktop and 360 px.

## Tech, APIs and models

| Layer    | Choice                                                                                                                     |
| -------- | -------------------------------------------------------------------------------------------------------------------------- |
| Frontend | React 19, Vite, TypeScript (strict), plain CSS                                                                             |
| API      | Vercel serverless function `api/review.ts`, zod validation, rate limit, cache, CSP headers                                 |
| AI       | Google Gemini free tier via `@google/genai` (`gemini-flash-lite-latest`, override with `GEMINI_MODEL`), JSON schema output |
| Tests    | Vitest, Testing Library, Playwright, axe-core                                                                              |
| Data     | None stored. No accounts, no database.                                                                                     |

## Changes from the Round 1 plan

- **Next.js + Tailwind → Vite + React + Vercel functions + plain CSS**, because our own starter template already had security headers, rate limiting, input validation, prompt-injection guard, AI fallback and test tooling. Same architecture, less setup risk.
- **Checks run in the browser**, not only on the server: the rules-only fallback works even if the API is unreachable.
- **Improvement 1 (assumptions log + click-to-highlight) shipped in Round 2**, ahead of plan.

## Round 3: three improvements

1. **Option cards for vague terms.** Each Unclear phrase gets 2–3 concrete choices (e.g. "order cakes" → WhatsApp enquiry / online cart with payment / phone number only) that drop straight into the client questions. Test: every flagged phrase in the 20 fixtures shows a reason and ≥ 2 options.
2. **Client-reply round trip.** Save the draft in the browser, paste the client's reply hours later; answered items become Confirmed with `[Reply]` quotes, and conflicts (a new budget, date or page count that contradicts the first message) are flagged. Test: 5 two-turn cases including 2 conflicts.
3. **One-page client sign-off summary.** When the decisions are settled, produce a clean printable summary the client approves, with every line traced to a quote or a reply.

## Responsible design

- Privacy: no accounts, nothing stored or logged on our side. A notice asks users to remove names and phone numbers, because the free Gemini tier may use prompts to improve models.
- Human oversight: every item shows its quote or reason; the user edits everything before copying.
- Accessibility: keyboard-only use (tabs support arrow keys), labels in words not colour alone, WCAG AA contrast, works at 360 px.

## Disclosures

- Built during the Round 2 window (10–13 Dec 2026) by Akhil M (solo).
- Starter template: our own hackathon kit (Vite + TypeScript + Vercel + Gemini, security and test tooling), disclosed here.
- AI coding tools used: Claude Code (Anthropic) and Antigravity.
- Sample and fixture requests are synthetic, written for testing; they are not real client messages.

## Run locally

```bash
npm ci
cp .env.example .env.local   # add a free key from https://aistudio.google.com/apikey
npm run dev                  # works without a key too (rules-only mode)
npm run check
```
