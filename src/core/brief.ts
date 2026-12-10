/**
 * @module core/brief
 * The draft brief: Confirmed-only facts, exclusions, a deliverables checklist
 * and every open decision as "To be confirmed". Plain text for copying.
 */
import { DECISIONS, checklistFor } from './checklist';
import { settledCount } from './review';
import type { DecisionId, ReviewItem, ReviewResult } from './types';

/** Decisions whose Confirmed items become deliverables-checklist lines. */
const DELIVERABLE_DECISIONS: readonly DecisionId[] = ['deliverable', 'features', 'pages'];

/** Structured brief, rendered by the UI and by {@link formatBrief}. */
export interface Brief {
  readonly request: string;
  readonly confirmed: readonly ReviewItem[];
  readonly excluded: readonly ReviewItem[];
  readonly deliverables: readonly string[];
  readonly open: readonly { readonly title: string; readonly detail: string }[];
  readonly settled: string;
}

/** Builds the brief from the (possibly user-edited) review. */
export function buildBrief(result: Pick<ReviewResult, 'request' | 'projectType' | 'items'>): Brief {
  const confirmed = result.items.filter((i) => i.label === 'confirmed');
  const { settled, total } = settledCount(result);
  const openDecisions = checklistFor(result.projectType).filter(
    (d) =>
      !result.items.some(
        (i) => i.decision === d && (i.label === 'confirmed' || i.label === 'excluded'),
      ),
  );
  return {
    request: result.request,
    confirmed,
    excluded: result.items.filter((i) => i.label === 'excluded'),
    deliverables: confirmed
      .filter((i) => DELIVERABLE_DECISIONS.includes(i.decision))
      .map((i) => i.value),
    open: openDecisions.map((d) => ({
      title: DECISIONS[d].title,
      detail: openDetail(result.items, d),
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
    ...section(
      'Not wanted:',
      brief.excluded.map((i) => `- ${itemLine(i)}`),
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
