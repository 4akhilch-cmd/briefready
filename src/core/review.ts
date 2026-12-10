/**
 * @module core/review
 * Builds the full review: verified proposals, vague phrases the model missed
 * (as Unclear), and Missing items for every checklist decision left open.
 */
import { DECISIONS, checklistFor, detectProjectType } from './checklist';
import type { DecisionId, Proposal, ReviewItem, ReviewMode, ReviewResult } from './types';
import { findVagueTerms } from './vague';
import { verifyProposals } from './verify';

/** Inputs for {@link buildReview}. */
export interface ReviewInput {
  readonly request: string;
  readonly proposals: readonly Proposal[];
  readonly mode: ReviewMode;
}

/** Runs checks, adds vague and missing items, and orders items by checklist. */
export function buildReview({ request, proposals, mode }: ReviewInput): ReviewResult {
  const projectType = detectProjectType(request);
  const checklist = checklistFor(projectType);
  const verified = verifyProposals(request, proposals);
  const inScope = verified.items.filter((item) => checklist.includes(item.decision));
  const withVague = [...inScope, ...vagueItems(request, inScope)];
  const items = [...withVague, ...missingItems(checklist, withVague)];
  const order = (d: DecisionId) => checklist.indexOf(d);
  items.sort((a, b) => order(a.decision) - order(b.decision));
  if (mode !== 'ai') return { request, projectType, mode, items, caught: [] };
  return { request, projectType, mode, items, caught: verified.caught, proposed: proposals.length };
}

/** Unclear items for vague phrases whose decision has no Confirmed item yet. */
function vagueItems(request: string, items: readonly ReviewItem[]): ReviewItem[] {
  const covered = (d: DecisionId) => items.some((i) => i.decision === d && i.label === 'confirmed');
  return findVagueTerms(request)
    .filter(
      (hit) =>
        !covered(hit.decision) &&
        !items.some((i) => i.decision === hit.decision && overlaps(i, hit.span)),
    )
    .map((hit) => ({
      id: `${hit.decision}-vague`,
      decision: hit.decision,
      label: 'unclear' as const,
      value: hit.phrase,
      quote: hit.phrase,
      span: hit.span,
      reason: hit.reason,
    }));
}

function overlaps(item: ReviewItem, span: { start: number; end: number }): boolean {
  return item.span !== undefined && item.span.start < span.end && span.start < item.span.end;
}

/** Missing items for checklist decisions that have no item at all. */
function missingItems(
  checklist: readonly DecisionId[],
  items: readonly ReviewItem[],
): ReviewItem[] {
  return checklist
    .filter((d) => !items.some((i) => i.decision === d))
    .map((d) => ({
      id: `${d}-missing`,
      decision: d,
      label: 'missing' as const,
      value: 'To be confirmed',
      reason: `${DECISIONS[d].title} was not mentioned`,
    }));
}

/** A decision is settled only by a Confirmed item; "not wanted" leaves the rest of it open. */
export function isSettled(items: readonly ReviewItem[], decision: DecisionId): boolean {
  return items.some((i) => i.decision === decision && i.label === 'confirmed');
}

/** Counts checklist decisions settled by a Confirmed item. */
export function settledCount(result: Pick<ReviewResult, 'projectType' | 'items'>): {
  settled: number;
  total: number;
} {
  const checklist = checklistFor(result.projectType);
  const settled = checklist.filter((d) => isSettled(result.items, d)).length;
  return { settled, total: checklist.length };
}

/** "1 item" / "3 items". */
function count(n: number, noun: string): string {
  return `${String(n)} ${noun}${n === 1 ? '' : 's'}`;
}

/** One-line audit of what the code did to the model's proposals. */
export function auditSummary(
  result: Pick<ReviewResult, 'mode' | 'caught' | 'items' | 'proposed'>,
): string {
  const missing = result.items.filter((i) => i.label === 'missing').length;
  const added = `${count(missing, 'Missing decision')} came from the fixed checklist, not the AI.`;
  if (result.mode !== 'ai' || result.proposed === undefined) {
    return `AI was not used for this review: keyword rules quoted the client directly. ${added}`;
  }
  const dropped = result.caught.filter((c) => c.kind === 'dropped').length;
  const changed = result.caught.length - dropped;
  const kept = Math.max(0, result.proposed - dropped - changed);
  return `Gemini proposed ${count(result.proposed, 'item')}. Code kept ${String(kept)} as proposed, changed ${String(changed)} and dropped ${String(dropped)}. ${added}`;
}
