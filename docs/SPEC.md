# BriefReady — Spec

## 1. Problem statement
Freelancers and small teams get project requests by chat/email that leave out pages, features, content, deadline or definition of done. BriefReady turns one pasted request into an honest draft brief: confirmed requirements separated from unclear wording and missing decisions, the original request quoted, a deliverables checklist and the questions to ask the client. The user edits and copies the result. Nothing appears as fact unless the client's own words prove it.

## 2. Judging criteria (Round 2, 100) → where we prove each
| Criterion | Weight | Evidence |
|---|---|---|
| Core workflow end to end | 30 | Paste → review → edit → copy on the live link, no login; e2e test `tests/e2e/flow.spec.ts` |
| Technical depth & reliability | 25 | `src/core` verifier (quote / vague / negation-hedge checks), rules-only fallback, cache, rate limit, ≥95% coverage |
| Progress against the plan | 20 | Round 1 PDF MVP fully built; Improvement 1 (assumptions log + highlight) shipped early |
| Three improvements named | 15 | README + PDF: option cards, client-reply round trip, sign-off summary (Round 3) |
| Usability | 10 | Samples, one screen, keyboard, axe clean, 360 px |

## 3. Users and the main journey
Freelance developers/designers and small agencies. Journey: paste request (or pick a sample) → Review → see Confirmed / Unclear / Missing with quotes highlighted in the original → edit items → Brief tab (deliverables checklist, "To be confirmed") → Questions tab (top 5–6 ticked) → Copy.

## 4. Features (Round 2)
- Original request shown, click an item to highlight its quote.
- Labels: Confirmed, Unclear, Missing, Excluded (explicit "no X").
- "AI assumptions caught" log (dropped / downgraded items, with reason).
- 9-decision web checklist, 6-decision general checklist (auto-detected).
- Editable brief: Confirmed-only; user upgrades need a note and show `[User-noted]`.
- Risk-ranked client questions, copy brief / copy questions.
- Works without AI (rules-only mode with a notice).

## 5. Out of scope (Round 2)
Accounts, server storage, pricing, contracts. Round 3: option cards, client-reply round trip, sign-off summary.

## 6. Rules decide, AI explains
Gemini only proposes `{decision,label,value,quote}` items (Confirmed/Unclear). `src/core` decides every final label: quote must exist in the request, vague-only values become Unclear, negation → Excluded, hedge → Unclear, unmentioned checklist decisions → Missing, question ranking and settled count.

## 7. API endpoints
| Route | Input | Output | Fallback |
|---|---|---|---|
| `POST /api/review` | `{text}` (15–4000 chars) | `{source, proposals[]}` | `[]` proposals → client runs rules-only review |

## 8. Quality bars
Coverage ≥ 95% on `src` and `api`; zero serious axe violations; CSP with no inline code.
