/**
 * @module core/conflicts
 * Finds in-request contradictions deterministically:
 * (a) premium/luxury vs cheap/low budget,
 * (b) "one page" vs ≥2 named pages or page count > 1,
 * (c) "simple"/"basic" + login/payments/booking/dashboard,
 * (d) budget < ₹10k with login or payments ("may not fit"),
 * (e) two different deadlines without a correction marker.
 */
import { findQuote } from './text';
import type { Conflict, ReviewItem, Span } from './types';

/** Output of conflict detection: conflicts plus any items downgraded to unclear. */
export interface ConflictCheck {
  readonly conflicts: readonly Conflict[];
  readonly items: readonly ReviewItem[];
}

const PREMIUM_WORDS = ['premium', 'luxury', 'high-end', 'high end'];
const CHEAP_WORDS = ['cheap', 'low budget', 'sasta', 'kam budget'];
const SIMPLE_WORDS = ['simple', 'basic'];
const COMPLEX_FEATURES = [
  'login',
  'payments',
  'payment',
  'booking',
  'dashboard',
  'cart',
  'checkout',
];
const PAGE_NAMES = [
  'home',
  'about',
  'contact',
  'menu',
  'gallery',
  'services',
  'pricing',
  'blog',
  'faq',
  'portfolio',
  'shop',
];

function findFirstMatch(
  text: string,
  terms: readonly string[],
): { quote: string; span: Span } | null {
  for (const term of terms) {
    const span = findQuote(text, term);
    if (span) return { quote: text.slice(span.start, span.end), span };
  }
  return null;
}

function checkStyleVsBudget(text: string): Conflict | null {
  const high = findFirstMatch(text, PREMIUM_WORDS);
  const low = findFirstMatch(text, CHEAP_WORDS);
  if (!high || !low) return null;
  return {
    id: 'conflict-style-budget',
    kind: 'style-budget',
    decision: 'budget',
    message: `Style "${high.quote}" conflicts with "${low.quote}" — confirm which priority wins.`,
    quotes: [high.quote, low.quote],
    spans: [high.span, low.span],
    question: `You asked for "${high.quote}" and "${low.quote}" — what is your maximum budget and preferred level of finish?`,
  };
}

function countNamedPages(text: string): { count: number; quote: string; span: Span } | null {
  const found: { name: string; span: Span }[] = [];
  for (const name of PAGE_NAMES) {
    const span = findQuote(text, name);
    if (span) found.push({ name, span });
  }
  if (found.length < 2) return null;
  found.sort((a, b) => a.span.start - b.span.start);
  const [first] = found;
  const last = found.at(-1);
  if (!first || !last) return null;
  const span = { start: first.span.start, end: last.span.end };
  return { count: found.length, quote: text.slice(span.start, span.end).slice(0, 60), span };
}

const PAGE_CONFLICT_ID = 'conflict-page-count';
const KIND_PAGE_COUNT = 'page-count' as const;

function checkPageCount(text: string, items: readonly ReviewItem[]): Conflict | null {
  const onePage = findFirstMatch(text, ['one page', 'single page', '1 page']);
  if (!onePage) return null;
  const multiItem = items.find(
    (i) => i.decision === 'pages' && !i.superseded && i.span && /[2-9]\d*/.test(i.value),
  );
  if (multiItem?.quote && multiItem.span) {
    return {
      id: PAGE_CONFLICT_ID,
      kind: KIND_PAGE_COUNT,
      decision: 'pages',
      message: `"${onePage.quote}" conflicts with "${multiItem.quote}" — confirm the page count.`,
      quotes: [onePage.quote, multiItem.quote],
      spans: [onePage.span, multiItem.span],
      question: `You mentioned both "${onePage.quote}" and "${multiItem.quote}" — is this a single page or multiple pages?`,
    };
  }
  const named = countNamedPages(text);
  if (!named) return null;
  return {
    id: PAGE_CONFLICT_ID,
    kind: KIND_PAGE_COUNT,
    decision: 'pages',
    message: `"${onePage.quote}" conflicts with ${String(named.count)} named sections/pages.`,
    quotes: [onePage.quote, named.quote],
    spans: [onePage.span, named.span],
    question: `You said "${onePage.quote}" but listed ${String(named.count)} pages (${named.quote}) — should they be sections on one page or separate pages?`,
  };
}

function checkSimpleVsComplex(text: string, items: readonly ReviewItem[]): Conflict | null {
  const simple = findFirstMatch(text, SIMPLE_WORDS);
  if (!simple) return null;
  const activeFeatures = items.filter(
    (i) => i.decision === 'features' && i.label !== 'excluded' && !i.superseded && i.span,
  );
  const complexItem = activeFeatures.find((i) =>
    COMPLEX_FEATURES.some((f) => i.value.toLowerCase().includes(f)),
  );
  if (!complexItem?.quote || !complexItem.span) return null;
  return {
    id: 'conflict-scope-complexity',
    kind: 'scope-complexity',
    decision: 'features',
    message: `"${simple.quote}" conflicts with "${complexItem.quote}", which adds build complexity.`,
    quotes: [simple.quote, complexItem.quote],
    spans: [simple.span, complexItem.span],
    question: `You asked for a "${simple.quote}" build plus "${complexItem.quote}" — do you need full ${complexItem.quote} in v1 or a simpler alternative?`,
  };
}

function parseInrAmount(value: string): number | null {
  if (/[$€£]|\busd\b|\bdollars?\b/i.test(value)) return null;
  const m = /(\d+(?:[.,]\d+)?)\s*(k|lakh|lakhs)?/i.exec(value.replaceAll(',', ''));
  if (!m?.[1]) return null;
  const num = Number.parseFloat(m[1]);
  const unit = m[2]?.toLowerCase();
  if (unit === 'k') return num * 1000;
  if (unit?.startsWith('lakh')) return num * 100_000;
  return num;
}

function checkBudgetVsScope(items: readonly ReviewItem[]): Conflict | null {
  const budgetItem = items.find(
    (i) => i.decision === 'budget' && !i.superseded && i.label !== 'excluded' && i.span,
  );
  if (!budgetItem?.quote || !budgetItem.span) return null;
  const amount = parseInrAmount(budgetItem.quote);
  if (amount === null || amount >= 10_000) return null;
  const heavy = items.find(
    (i) =>
      i.decision === 'features' &&
      i.label !== 'excluded' &&
      !i.superseded &&
      i.span &&
      /\b(?:login|payments?)\b/i.test(i.value),
  );
  if (!heavy?.quote || !heavy.span) return null;
  return {
    id: 'conflict-budget-scope',
    kind: 'budget-scope',
    decision: 'budget',
    message: `Budget "${budgetItem.quote}" may not fit "${heavy.quote}" — confirm scope or budget.`,
    quotes: [budgetItem.quote, heavy.quote],
    spans: [budgetItem.span, heavy.span],
    question: `Your budget ("${budgetItem.quote}") may not fit "${heavy.quote}" — would you prefer to increase the budget or drop ${heavy.quote} from v1?`,
  };
}

function checkTwoDeadlines(items: readonly ReviewItem[]): Conflict | null {
  const active = items.filter(
    (i) =>
      i.decision === 'deadline' &&
      !i.superseded &&
      i.label !== 'excluded' &&
      i.label !== 'missing' &&
      i.span &&
      i.quote,
  );
  if (active.length < 2) return null;
  const first = active[0];
  const second = active.find((i) => i.quote?.toLowerCase() !== first?.quote?.toLowerCase());
  if (!first?.quote || !first.span || !second?.quote || !second.span) return null;
  return {
    id: 'conflict-deadline',
    kind: 'deadline',
    decision: 'deadline',
    message: `Two different deadlines given: "${first.quote}" and "${second.quote}".`,
    quotes: [first.quote, second.quote],
    spans: [first.span, second.span],
    question: `You gave two deadlines ("${first.quote}" and "${second.quote}") — which exact date is the real deadline?`,
  };
}

/** Detects in-request contradictions and downgrades conflicting page/deadline items to unclear. */
export function detectConflicts(text: string, items: readonly ReviewItem[]): ConflictCheck {
  const conflicts = [
    checkStyleVsBudget(text),
    checkPageCount(text, items),
    checkSimpleVsComplex(text, items),
    checkBudgetVsScope(items),
    checkTwoDeadlines(items),
  ].filter((c): c is Conflict => c !== null);

  const downgradeDecisions = new Set(
    conflicts
      .filter((c) => c.kind === KIND_PAGE_COUNT || c.kind === 'deadline')
      .map((c) => c.decision),
  );
  const updated =
    downgradeDecisions.size === 0
      ? [...items]
      : items.map((item) =>
          downgradeDecisions.has(item.decision) && item.label === 'confirmed' && !item.superseded
            ? { ...item, label: 'unclear' as const, reason: 'conflicting statements in request' }
            : item,
        );
  return { conflicts, items: updated };
}
