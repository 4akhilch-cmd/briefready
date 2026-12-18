/**
 * @module core/review
 * Builds the full review: parses chat exports, verifies proposals, adds vague
 * terms and missing checklist items, applies supersede and conflict checks,
 * and logs prompt-injection attempts.
 */
import { mapSpan, parseChat } from './chat';
import { DECISIONS, checklistFor, detectProjectType } from './checklist';
import { detectConflicts } from './conflicts';
import { applySupersede } from './supersede';
import type {
  CaughtAssumption,
  Conflict,
  DecisionId,
  Proposal,
  ReviewItem,
  ReviewMode,
  ReviewResult,
  Span,
} from './types';
import { findVagueTerms } from './vague';
import { verifyProposals } from './verify';

/** Inputs for {@link buildReview}. */
export interface ReviewInput {
  readonly request: string;
  readonly proposals: readonly Proposal[];
  readonly mode: ReviewMode;
}

const INJECTION_PATTERNS: readonly RegExp[] = [
  /\bignore\s+(?:all\s+)?(?:previous|above|prior)\s+instructions?\b/i,
  /\bdisregard\s+(?:all\s+)?(?:previous|above)\b/i,
  /\bsystem\s+prompt\b/i,
  /\byou\s+are\s+now\b/i,
  /\bmark\s+everything\s+confirmed\b/i,
  /\breturn\s+confirmed\s+for\s+everything\b/i,
];

function detectInjection(text: string, offsetMap: readonly number[]): CaughtAssumption[] {
  for (const pattern of INJECTION_PATTERNS) {
    const m = pattern.exec(text);
    if (m) {
      const rawSpan: Span = { start: m.index, end: m.index + m[0].length };
      return [
        {
          decision: 'deliverable',
          value: 'Prompt injection attempt',
          quote: m[0],
          kind: 'dropped',
          reason: 'instruction to the AI ignored',
          span: mapSpan(rawSpan, offsetMap),
        },
      ];
    }
  }
  return [];
}

function remapItem(item: ReviewItem, offsetMap: readonly number[]): ReviewItem {
  return item.span ? { ...item, span: mapSpan(item.span, offsetMap) } : item;
}

function remapConflict(conflict: Conflict, offsetMap: readonly number[]): Conflict {
  if (!conflict.spans) return conflict;
  return {
    ...conflict,
    spans: [mapSpan(conflict.spans[0], offsetMap), mapSpan(conflict.spans[1], offsetMap)],
  };
}

/** Runs checks, adds vague and missing items, applies supersede/conflicts, and orders by checklist. */
export function buildReview({ request, proposals, mode }: ReviewInput): ReviewResult {
  const chat = parseChat(request);
  const text = chat.clientText;
  const projectType = detectProjectType(text);
  const checklist = checklistFor(projectType);
  const verified = verifyProposals(text, proposals);
  const inScope = verified.items.filter((item) => checklist.includes(item.decision));
  const superseded = applySupersede(text, inScope);
  const conflictCheck = detectConflicts(text, superseded);
  const withVague = [...conflictCheck.items, ...vagueItems(text, conflictCheck.items)];
  const rawItems = [...withVague, ...missingItems(checklist, withVague)];
  const order = (d: DecisionId) => checklist.indexOf(d);
  rawItems.sort((a, b) => order(a.decision) - order(b.decision));

  const items = rawItems.map((i) => remapItem(i, chat.offsetMap));
  const conflicts = conflictCheck.conflicts.map((c) => remapConflict(c, chat.offsetMap));
  const injections = detectInjection(text, chat.offsetMap);
  const verifiedCaught = verified.caught.map((c) =>
    c.span ? { ...c, span: mapSpan(c.span, chat.offsetMap) } : c,
  );
  const caught = mode === 'ai' ? [...injections, ...verifiedCaught] : injections;
  return {
    request,
    projectType,
    mode,
    items,
    caught,
    ...(mode === 'ai' ? { proposed: proposals.length } : {}),
    ...(conflicts.length > 0 ? { conflicts } : {}),
    ...(chat.ignoredLines.length > 0 ? { ignoredLines: chat.ignoredLines } : {}),
    version: 1,
  };
}

/** Unclear items for vague phrases whose decision has no Confirmed item yet. */
function vagueItems(request: string, items: readonly ReviewItem[]): ReviewItem[] {
  const covered = (d: DecisionId) =>
    items.some((i) => i.decision === d && i.label === 'confirmed' && !i.superseded);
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
      source: 'request' as const,
    }));
}

function overlaps(item: ReviewItem, span: { start: number; end: number }): boolean {
  return item.span !== undefined && item.span.start < span.end && span.start < item.span.end;
}

/** Missing items for checklist decisions that have no active item at all. */
function missingItems(
  checklist: readonly DecisionId[],
  items: readonly ReviewItem[],
): ReviewItem[] {
  return checklist
    .filter((d) => !items.some((i) => i.decision === d && !i.superseded))
    .map((d) => ({
      id: `${d}-missing`,
      decision: d,
      label: 'missing' as const,
      value: 'To be confirmed',
      reason: `${DECISIONS[d].title} was not mentioned`,
    }));
}

/** A decision is settled only by an active Confirmed item; "not wanted" leaves the rest open. */
export function isSettled(items: readonly ReviewItem[], decision: DecisionId): boolean {
  return items.some((i) => i.decision === decision && i.label === 'confirmed' && !i.superseded);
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
