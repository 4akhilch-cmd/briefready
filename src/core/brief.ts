/**
 * @module core/brief
 * The draft brief: Confirmed-only facts, exclusions, a deliverables checklist
 * and every open decision as "To be confirmed". Plain text for copying.
 */
import { DECISIONS, checklistFor } from './checklist';
import { isSettled, settledCount } from './review';
import type { DecisionId, ReviewItem, ReviewResult } from './types';
import { HEDGE_REASON } from './verify';

/** Decisions whose Confirmed items become deliverables-checklist lines. */
const DELIVERABLE_DECISIONS: readonly DecisionId[] = ['deliverable', 'features', 'pages'];

/** Structured brief, rendered by the UI and by {@link formatBrief}. */
export interface Brief {
  readonly request: string;
  readonly confirmed: readonly ReviewItem[];
  readonly excluded: readonly ReviewItem[];
  readonly excludedOptions: readonly string[];
  readonly maybeLater: readonly ReviewItem[];
  readonly deliverables: readonly string[];
  readonly open: readonly { readonly title: string; readonly detail: string }[];
  readonly settled: string;
}

const LEADING_PREFIXES = [
  'actually ',
  'please ',
  'make it ',
  'i want ',
  'we want ',
  'i need ',
  'we need ',
  'should have ',
  'must have ',
  'need ',
  'want ',
  'add ',
  'just ',
  'only ',
];

/** Strips leading request verbs ("make it 6 pages" → "6 pages") and capitalises. */
export function normaliseDeliverable(value: string): string {
  let out = value.trim();
  let changed = true;
  while (changed) {
    changed = false;
    const lower = out.toLowerCase();
    const match = LEADING_PREFIXES.find((p) => lower.startsWith(p));
    if (match) {
      out = out.slice(match.length).trim();
      changed = true;
    }
  }
  if (out.length === 0) return value.trim();
  return out.charAt(0).toUpperCase() + out.slice(1);
}

/** Builds the brief from the (possibly user-edited) review. */
export function buildBrief(
  result: Pick<ReviewResult, 'request' | 'projectType' | 'items' | 'excludedOptions'>,
): Brief {
  const active = result.items.filter((i) => !i.superseded);
  const confirmed = active.filter((i) => i.label === 'confirmed');
  const { settled, total } = settledCount(result);
  const openDecisions = checklistFor(result.projectType).filter((d) => !isSettled(result.items, d));
  return {
    request: result.request,
    confirmed,
    excluded: active.filter((i) => i.label === 'excluded'),
    excludedOptions: result.excludedOptions ?? [],
    maybeLater: active.filter((i) => i.label === 'unclear' && i.reason === HEDGE_REASON),
    deliverables: confirmed
      .filter((i) => DELIVERABLE_DECISIONS.includes(i.decision))
      .map((i) => normaliseDeliverable(i.value)),
    open: openDecisions.map((d) => ({
      title: DECISIONS[d].title,
      detail: openDetail(active, d),
    })),
    settled: `${String(settled)} of ${String(total)} decisions settled`,
  };
}

function openDetail(items: readonly ReviewItem[], decision: DecisionId): string {
  const unclear = items.find((i) => i.decision === decision && i.label === 'unclear');
  return unclear?.quote ? `To be confirmed ("${unclear.quote}" is unclear)` : 'To be confirmed';
}

/** One brief line: value, then the client's words or the user's note. */
export function itemLine(item: ReviewItem): string {
  const title = DECISIONS[item.decision].title;
  if (item.userNote) return `${title}: ${item.value} [User-noted: ${item.userNote}]`;
  return item.quote ? `${title}: ${item.value} — "${item.quote}"` : `${title}: ${item.value}`;
}

const section = (heading: string, lines: readonly string[]) =>
  lines.length > 0 ? [``, heading, ...lines] : [];

/** Plain-text brief, ready to paste into email, chat or a doc. */
export function formatBrief(brief: Brief): string {
  return [
    'DRAFT PROJECT BRIEF (BriefReady)',
    brief.settled,
    '',
    'Original request:',
    ...brief.request.split('\n').map((l) => `> ${l}`),
    ...section(
      'Confirmed (client’s own words):',
      brief.confirmed.map((i) => `- ${itemLine(i)}`),
    ),
    ...section('Not included:', [
      ...brief.excluded.map((i) => `- ${itemLine(i)}`),
      ...brief.excludedOptions.map((o) => `- ${o} [User-noted: not included]`),
    ]),
    ...section(
      'Maybe later (not in this price):',
      brief.maybeLater.map((i) => `- ${itemLine(i)}`),
    ),
    ...section(
      'Deliverables checklist:',
      brief.deliverables.map((d) => `[ ] ${d}`),
    ),
    ...section(
      'To be confirmed:',
      brief.open.map((o) => `- ${o.title}: ${o.detail}`),
    ),
  ].join('\n');
}
