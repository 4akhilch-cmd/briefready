# BriefReady

Turn a messy, vague client request into an evidence-backed project brief, prioritised questions, and a printable sign-off sheet — where nothing appears as a fact unless the client's own words prove it.

**Live demo:** https://briefready-delta-dusky.vercel.app (no login · works offline in rules-only mode too)

![BriefReady Review Screen](docs/screenshot.png)

## 30-second judge path

1. Click **Bakery website** (or paste any messy WhatsApp chat) and click **Review request** — instant rules result appears in < 0.5 s and upgrades with Gemini; click **Show in request** on any item or **See the checker catch a fake quote** in the assumptions log.
2. On any **Unclear** card, tick an option chip (e.g. `WhatsApp enquiry only`) and open the **Questions** tab to see `(a) WhatsApp enquiry only` formatted into the client message.
3. Paste a client reply in **Client replied? Paste the reply** (e.g. `5 pages is fine, launch on 20 January, budget can go to 35,000`), watch the settled meter move and the budget conflict flag, then open **Sign-off summary** to see the blocker gate and `untraced: 0` footer.

## Complete feature list

- **Messy-chat & multilingual parser (`src/core/chat.ts`, `src/core/context.ts`):** strips WhatsApp/Telegram timestamps and excludes freelancer lines (`Me:`, `You:`) listed under _"Not read as the client's words"_; ignores quoted email replies (`>`); handles Hindi Devanagari (`नहीं`, `वेबसाइट`) and Hinglish (`jaldi`, `sasta`, `nahi chahiye`, `baad mein`).
- **Clause-level verification (`src/core/verify.ts`):** clause-level negation (`"no booking, just whatsapp button"` → Booking = Not wanted, WhatsApp = Confirmed), undecided guard (`"budget not fixed yet"` → Unclear), relative-date downgrade (`"next friday"` → Unclear), approximate-budget formatting (`"around 20k"` → `≈ ₹20k (approximate)` + cap question).
- **Change-of-mind & contradiction detection (`src/core/supersede.ts`, `src/core/conflicts.ts`):** strikes through superseded numbers (`"3-4 pages"` → `"actually make it 6 pages"`); flags in-request contradictions (`premium` vs `cheap`, `one page` vs 6 named pages, `simple` + login/payments, budget < ₹10k with login/payments, two deadlines) in a **"Doesn't add up"** box with top-ranked questions.
- **Improvement 1 — Option cards for vague terms (`src/core/options.ts`, `OptionChips.tsx`):** every Unclear item shows _"Builder could read / Client could read"_ plus 2–3 concrete choices that drop into client questions as `(a) … (b) …`, with one-click **"Not included"** for out-of-scope options.
- **Improvement 2 — Client-reply round trip (`src/core/reply.ts`, `ReplyBox.tsx`):** paste a client reply hours later (persisted in `localStorage`); runs the same 3 checks on the reply, marks answered items Confirmed `[Reply]`, flags budget/deadline/pages conflicts with **Keep original / Use reply**, logs _"What changed (v2)"_ and _"Not matched"_, and supports **Undo last reply**.
- **Improvement 3 — One-page sign-off summary (`src/core/signoff.ts`, `SignOffPanel.tsx`):** printable A4 client approval sheet with `[Quote]` / `[Reply]` / `[User-noted]` traceability badges, **"Not included"** and **"Maybe later (not in this price)"** sections, live blocker gate (_"Not ready for sign-off"_ → _"Copy the blocker questions"_ until 0 blockers remain → _"Print / Save as PDF"_), and computed traceability footer (`Lines: N · traced: N · untraced: 0`).
- **Privacy & resilience (`src/lib/pii.ts`, `src/lib/api-client.ts`, `src/core/share-link.ts`):** masks phone numbers, emails, UPI IDs, Aadhaar, and PAN before sending to Gemini and restores them locally; instant rules result (< 0.5 s) + background AI upgrade with 8 s timeout and 1 retry; **stateless `#q=` client answer link** with clickable options and `wa.me` WhatsApp send-back; **up to 10 saved briefs** in `localStorage` with one-click Open/Delete; live typing hints; Markdown (`.md`), WhatsApp, `.txt`, and A4 PDF exports; 15,000-character input cap.

## Architecture: "AI proposes, code decides"

```mermaid
flowchart LR
  U[Client request / chat] --> P[PII mask + instant rules]
  P --> UI[Instant Review <0.5s]
  P -->|POST /api/review| API[Vercel /api/review + Gemini JSON schema]
  API -->|proposals + local PII restore| V[src/core verifier]
  P -->|fallback on 429/500/timeout| V
  V --> A[Check A: exact quote match]
  A --> B[Check B: vague-only & relative dates]
  B --> C[Check C: clause negation, hedge, undecided]
  C --> D[Supersede + Conflicts + Fixed Checklist]
  D --> O[Review · Brief · Questions · Sign-off]
```

Gemini only proposes `{decision, label, value, quote}`. Pure TypeScript in `src/core/` decides every final label and generates every Missing item from the fixed checklist (10 web/app decisions or 7 general decisions).

## The three Round 3 improvements (pass/fail results)

| Improvement (promised in Round 2)   | Delivered                                                                                                                                                                                                | Pass/fail result                                                                                                              |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| **1. Option cards for vague terms** | `core/options.ts` + `OptionChips.tsx`: reason, Builder/Client read split, 2–3 choices injected into questions as `(a)/(b)/(c)`, one-click "Not included".                                                | **PASS** — **28/28 (100%)** flagged unclear phrases across all 20 standard + 12 messy fixtures show a reason and ≥ 2 options. |
| **2. Client-reply round trip**      | `core/reply.ts` + `hooks/useReply.ts` + `ReplyBox.tsx`: same 3 checks on reply, `[Reply]` badges, budget/date/pages conflict resolution, v1→v2 diff, unmatched drawer, Undo, `localStorage` persistence. | **PASS** — **5/5** two-turn reply fixtures pass (including budget conflict and date conflict); e2e reload + resume verified.  |
| **3. One-page sign-off summary**    | `core/signoff.ts` + `SignOffPanel.tsx` + `@media print` A4 CSS: traced badges, Not included / Maybe later, live blocker gate, computed footer.                                                           | **PASS** — **0 untraced lines** across all 5 reply cases; e2e gate verified (blocked → resolved → unlocked).                  |

## Eval numbers (`npm run eval`, no API key required)

| Metric                                          |           Result | Target |
| ----------------------------------------------- | ---------------: | -----: |
| Requests evaluated (20 standard + 12 messy)     |               32 |     32 |
| Total review items checked                      |              323 |      — |
| Confirmed-without-quote                         |            **0** |      0 |
| Flagged vague/unclear phrases with ≥ 2 options  | **28/28 (100%)** |   100% |
| Two-turn reply cases passed                     |          **5/5** |    5/5 |
| Untraced sign-off summary lines (5 reply cases) |            **0** |      0 |

## Reliability matrix (`tests/e2e/reliability.spec.ts` & `a11y.spec.ts`)

All 16 Playwright e2e tests (desktop + 360 px mobile) pass with **0 serious/critical WCAG 2.2 AA violations**:
empty submit · 1–14 chars · only emoji · 15,000 chars · 15,001 chars (blocked with message) · non-project text · prompt injection · Hindi Devanagari · Hinglish · WhatsApp chat export · email thread · API 500 · API 429 · API 20 s delay (instant rules stays, no hang) · double-click Review (1 request) · refresh mid-review & after reply · Undo · corrupt `localStorage` draft reset · keyboard-only tabs · 360 px mobile layout.

## Known limitations

- **No server storage or multi-device sync:** drafts live only in browser `localStorage` (one active draft at a time; clearing browser data deletes it).
- **No client shareable answer link yet:** clients answer by pasting their reply into WhatsApp/email and the builder pastes it back into BriefReady (deferred to post-hackathon v1.1).
- **Rules-only coverage on unusual phrasing:** when Gemini is unavailable, keyword rules cover common English/Hinglish/Hindi patterns but may miss uncommon phrasing (nothing is ever invented; missed items stay "To be confirmed").
- **Single-step undo:** Undo reverts the most recent edit/delete or most recent reply (not an arbitrary multi-step stack).

## Roadmap

| Phase                                                   | Timeline                  | Effort | Deliverables                                                                                                                      |
| ------------------------------------------------------- | ------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------- |
| **v1.1 — Client reply link & multi-draft**              | 2 weeks (Jan 2027)        | ~12 h  | Stateless `#fragment` client question link (`wa.me` reply), up to 10 named local drafts in `localStorage`, multi-step undo stack. |
| **v1.2 — Custom templates & Indian regional languages** | 1–3 months (Feb–Mar 2027) | ~30 h  | Editable agency checklists (SaaS, branding, video), Tamil/Telugu/Marathi negation rules, PDF branding header.                     |
| **v2.0 — Optional team sync**                           | 6 months (Jun 2027)       | ~60 h  | Opt-in workspace sync, client e-signature audit trail, CRM/WhatsApp Business webhook import.                                      |

## Privacy & disclosures

- **Privacy:** no accounts, no database, nothing stored on our server. Phone numbers, emails, UPI IDs, Aadhaar, and PAN are masked client-side before sending to Gemini and restored locally.
- **Disclosures:** Round 3 built inside the 16–19 Dec 2026 window by **Akhil M** (solo team **AkhilBuilds**). Built on our own disclosed hackathon starter kit (Vite + TypeScript + Vercel + Gemini + quality gates). AI coding tools used: **Claude Code (Anthropic)** and **Google Antigravity**. All sample and fixture requests are synthetic test inputs.

## Run locally & test

```bash
npm ci
cp .env.example .env.local   # optional: free key from https://aistudio.google.com/apikey
npm run dev                  # works without a key (instant rules-only mode)
npx vercel dev               # run locally with the /api/review serverless function
npm run check                # lint, dupes, typecheck, 147 unit tests (≥95% cov), build, 18 e2e+axe tests
npm run eval                 # offline deterministic eval (writes docs/EVAL.md)
```
