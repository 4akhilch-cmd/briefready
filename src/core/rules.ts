/**
 * @module core/rules
 * Keyword rules that propose items without any AI. Used when Gemini is
 * unavailable; the proposals still go through the same three checks.
 */
import type { DecisionId, Proposal } from './types';

/** Regex alternation of plain words/phrases. */
const anyOf = (list: readonly string[]) => `(?:${list.join('|')})`;
/** Up to `n` more characters inside the same clause. */
const rest = (n: number) => `[^.,;!?\\n]{0,${String(n)}}`;

const MONTH = `${anyOf(['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'])}[a-z]*`;
const WEEKDAY = `${anyOf(['mon', 'tues', 'wednes', 'thurs', 'fri', 'satur', 'sun'])}day`;
const CURRENCY = anyOf(['₹', 'rs\\.?', 'inr', '\\$', 'usd', '€', '£']);
const UNIT = anyOf(['k', 'lakhs?', 'rupees', 'dollars', 'usd', 'inr']);

const DELIVERABLES = [
  'web ?site',
  'web app',
  'mobile app',
  'android app',
  'ios app',
  'app',
  'landing page',
  'online store',
  'online shop',
  'e-?commerce site',
  'site',
  'store',
  'shop',
  'portal',
  'logo',
  'video',
  'brochure',
  'dashboard',
  'chatbot',
  'portfolio',
  'presentation',
  'poster',
  'flyer',
  'automation',
  'script',
];
const FEATURES = [
  'contact form',
  'online booking',
  'booking',
  'payments?',
  'login',
  'sign ?up',
  'cart',
  'checkout',
  'live chat',
  'search',
  'newsletter',
  'blog',
  'gallery',
  'whatsapp(?:\\s+button)?',
  'online ordering',
  'reviews',
  'admin panel',
];
const PAGES = ['home', 'about', 'contact', 'menu', 'gallery', 'services', 'pricing', 'blog', 'faq'];
const AUDIENCE = anyOf([
  'people',
  'users',
  'customers',
  'clients',
  'visitors',
  'members',
  'students',
  'patients',
  'buyers',
]);

/** One keyword rule: matches become Confirmed proposals for `decision`. */
interface Rule {
  readonly decision: DecisionId;
  readonly pattern: RegExp;
}

const rule = (decision: DecisionId, alternatives: readonly string[]): Rule => ({
  decision,
  pattern: new RegExp(alternatives.join('|'), 'giu'),
});

/** Rule table. Every match is a real span of the request. */
export const RULES: readonly Rule[] = [
  rule('deliverable', [`\\b${anyOf(DELIVERABLES)}\\b(?: for ${rest(30)})?`, `वेबसाइट|ऐप`]),
  rule('budget', [
    `${CURRENCY}\\s?\\d[\\d,.]*\\s?${UNIT}?\\b`,
    `\\b\\d[\\d,.]*\\s?${UNIT}\\b`,
    `\\bbudget\\s+(?:is\\s+|can\\s+go\\s+(?:up\\s+)?to\\s+|up\\s+to\\s+)?(?:around\\s+|approx\\s+|max\\s+)?${CURRENCY}?\\s?\\d[\\d,.]*\\s?${UNIT}?\\b`,
    `\\bbudget\\s+(?:is\\s+)?(?:not\\s+(?:fixed|decided|sure|final)|tbd)\\b`,
  ]),
  rule('deadline', [
    `\\b${anyOf(['by', 'before', 'within', 'in', 'on'])}\\s+\\d+\\s+${anyOf(['days?', 'weeks?', 'months?'])}\\b`,
    `\\b(?:latest\\s+)?${anyOf(['by', 'before', 'on'])}\\s+(?:next\\s+|this\\s+)?${anyOf([WEEKDAY, 'week', 'month\\s+end', 'end\\s+of\\s+(?:the\\s+)?month', 'month', 'diwali', 'holi', 'eid'])}\\b`,
    `\\b${anyOf(['by', 'before', 'on'])}\\s+\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH}(?:\\s+\\d{4})?`,
    `\\b${anyOf(['by', 'before', 'on'])}\\s+${MONTH}\\s+\\d{1,2}(?:st|nd|rd|th)?\\b`,
    `\\b${anyOf(['by', 'before', 'on'])}\\s+\\d{1,2}[/-]\\d{1,2}[/-]\\d{2,4}\\b`,
    `\\b(?:kal|agle\\s+hafte)\\b`,
  ]),
  rule('pages', [
    `\\bpages?\\s*[:\\-]\\s*\\d+(?:\\s*-\\s*\\d+)?\\b`,
    `\\b\\d+(?:\\s*-\\s*\\d+)?\\s*${anyOf(['pages?', 'screens?'])}\\b`,
    `\\d+\\s*पेज`,
    `\\b(?:one|single)\\s+page\\b`,
    `\\b${anyOf(PAGES)}\\s+${anyOf(['pages?', 'sections?'])}\\b`,
  ]),
  rule('hosting', [
    `\\balready\\s+have\\s+(?:a\\s+)?(?:domain|hosting)${rest(25)}`,
    `\\b${anyOf(['domain', 'hosting', 'godaddy', 'hostinger', 'netlify', 'vercel', 'namecheap', 'cloudflare'])}\\b${rest(25)}`,
  ]),
  rule('content', [
    `\\b${anyOf(['we', 'i'])}(?: will|'ll)? ${anyOf(['provide', 'give', 'send', 'share', 'supply'])}\\b${rest(40)}`,
  ]),
  rule('features', [
    `\\b${anyOf(['let', 'allow', 'enable'])}s? ${AUDIENCE}\\b${rest(40)}`,
    `\\b${AUDIENCE} ${anyOf(['can', 'should', 'must', 'will'])}\\b${rest(40)}`,
    `\\b${anyOf(FEATURES)}\\b`,
    `ऑनलाइन\\s+ऑर्डर|ऑनलाइन\\s+बुकिंग`,
  ]),
  rule('revisions', [
    `\\b${anyOf(['\\d+', 'one', 'two', 'three', 'four', 'five'])}\\s+${anyOf(['rounds? of', 'free'])}?\\s*${anyOf(['revisions?', 'changes', 'edits', 'iterations'])}\\b`,
  ]),
  rule('done', [
    `\\b${anyOf(['done when', 'complete when', 'finished when', 'sign[- ]?off', 'approval', 'acceptance'])}\\b${rest(40)}`,
  ]),
];

const MAX_PER_RULE = 6;

/** Cuts a match that ends inside a word back to the last whole word. */
export function wholeWords(request: string, start: number, match: string): string {
  const next = request.charAt(start + match.length);
  const cut = /[\p{L}\p{M}\p{N}]/u.test(next)
    ? match.slice(0, Math.max(0, match.lastIndexOf(' ')))
    : match;
  return cut.trim();
}

/** Proposes Confirmed items from keyword matches (never invents text). */
export function rulesProposals(request: string): Proposal[] {
  return RULES.flatMap(({ decision, pattern }) =>
    [...request.matchAll(pattern)]
      .slice(0, MAX_PER_RULE)
      .map((m) => wholeWords(request, m.index, m[0]))
      .filter((quote) => quote.length > 0)
      .map((quote) => ({ decision, label: 'confirmed' as const, value: quote, quote })),
  );
}
