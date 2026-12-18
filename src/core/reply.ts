/**
 * @module core/reply
 * Improvement 2: client-reply round trip. Runs the same 3 verification checks
 * on the reply text, upgrades open items to Confirmed [Reply], flags conflicts
 * on already-confirmed budget/deadline/pages without silently overwriting, and
 * tracks version history, "What changed", and unmatched reply lines.
 */
import { DECISIONS, checklistFor } from './checklist';
import { normalise } from './text';
import type {
  ClientReply,
  Conflict,
  DecisionId,
  Proposal,
  ReviewItem,
  ReviewResult,
  Span,
} from './types';
import { verifyProposals } from './verify';

const CONFLICT_DECISIONS: ReadonlySet<DecisionId> = new Set(['budget', 'deadline', 'pages']);

interface MergeState {
  items: ReviewItem[];
  conflicts: Conflict[];
  changes: string[];
  readonly replyIndex: number;
}

function sameValue(a: string, b: string): boolean {
  return normalise(a).text === normalise(b).text;
}

function pushReplyConflict(state: MergeState, orig: ReviewItem, replyItem: ReviewItem): void {
  const decision = replyItem.decision;
  const origQuote = orig.quote ?? orig.value;
  const replyQuote = replyItem.quote ?? replyItem.value;
  state.conflicts.push({
    id: `reply-conflict-${decision}-${String(state.replyIndex)}`,
    kind: 'reply',
    decision,
    message: `${DECISIONS[decision].title} reply "${replyQuote}" differs from original "${origQuote}".`,
    quotes: [origQuote, replyQuote],
    question: `Original said "${origQuote}" and reply says "${replyQuote}" — which ${DECISIONS[decision].title.toLowerCase()} should we use?`,
    originalItemId: orig.id,
    replyValue: replyItem.value,
    replyQuote,
    ...(replyItem.span ? { replySpan: replyItem.span } : {}),
  });
  state.changes.push(
    `${DECISIONS[decision].title}: conflict flagged ("${origQuote}" vs "${replyQuote}")`,
  );
}

function mergeConfirmedItem(state: MergeState, replyItem: ReviewItem): void {
  const decision = replyItem.decision;
  const existingConfirmed = state.items.find(
    (i) => i.decision === decision && i.label === 'confirmed' && !i.superseded,
  );
  if (existingConfirmed && CONFLICT_DECISIONS.has(decision)) {
    if (!sameValue(existingConfirmed.value, replyItem.value)) {
      pushReplyConflict(state, existingConfirmed, replyItem);
    }
    return;
  }
  const openIdx = state.items.findIndex(
    (i) =>
      i.decision === decision && !i.superseded && (i.label === 'missing' || i.label === 'unclear'),
  );
  const nextItem: ReviewItem = {
    ...replyItem,
    id: `${decision}-reply-${String(state.replyIndex)}-${String(state.items.length)}`,
    source: 'reply',
    replyIndex: state.replyIndex,
  };
  const prev = state.items[openIdx];
  if (openIdx >= 0 && prev) {
    state.items[openIdx] = nextItem;
    state.changes.push(`${DECISIONS[decision].title}: ${prev.value} → ${nextItem.value} [Reply]`);
    return;
  }
  state.items.push(nextItem);
  state.changes.push(`${DECISIONS[decision].title}: added ${nextItem.value} [Reply]`);
}

function mergeOtherItem(state: MergeState, replyItem: ReviewItem): void {
  const tagged: ReviewItem = {
    ...replyItem,
    id: `${replyItem.decision}-reply-${String(state.replyIndex)}-${String(state.items.length)}`,
    source: 'reply',
    replyIndex: state.replyIndex,
  };
  if (replyItem.label === 'excluded') {
    state.items.push(tagged);
    state.changes.push(
      `${DECISIONS[replyItem.decision].title}: excluded "${replyItem.value}" [Reply]`,
    );
    return;
  }
  const missingIdx = state.items.findIndex(
    (i) => i.decision === replyItem.decision && i.label === 'missing',
  );
  if (missingIdx >= 0) {
    state.items[missingIdx] = tagged;
    state.changes.push(
      `${DECISIONS[replyItem.decision].title}: still unclear ("${replyItem.value}")`,
    );
  }
}

function findUnmatchedClauses(replyText: string, matchedSpans: readonly Span[]): string[] {
  const unmatched: string[] = [];
  let cursor = 0;
  for (const raw of replyText.split(/[.,;!\n]+/)) {
    const start = replyText.indexOf(raw, cursor);
    const end = start + raw.length;
    cursor = end;
    const trimmed = raw.trim();
    if (trimmed.length < 4) continue;
    const covered = matchedSpans.some((s) => s.start < end && start < s.end);
    if (!covered) unmatched.push(trimmed);
  }
  return unmatched;
}

/** Applies a client reply to an existing review, bumping version and logging changes. */
export function applyReply(
  current: ReviewResult,
  replyText: string,
  proposals: readonly Proposal[],
): ReviewResult {
  const checklist = checklistFor(current.projectType);
  const verified = verifyProposals(replyText, proposals);
  const inScope = verified.items.filter((i) => checklist.includes(i.decision));
  const replies = current.replies ?? [];
  const replyIndex = replies.length;
  const state: MergeState = {
    items: [...current.items],
    conflicts: [...(current.conflicts ?? [])],
    changes: [],
    replyIndex,
  };

  for (const item of inScope) {
    if (item.label === 'confirmed') mergeConfirmedItem(state, item);
    else mergeOtherItem(state, item);
  }

  const order = (d: DecisionId) => checklist.indexOf(d);
  state.items.sort((a, b) => order(a.decision) - order(b.decision));

  const matchedSpans = inScope.flatMap((i) => (i.span ? [i.span] : []));
  const version = (current.version ?? 1) + 1;
  const replyEntry: ClientReply = {
    text: replyText,
    version,
    changes: state.changes,
    unmatched: findUnmatchedClauses(replyText, matchedSpans),
  };

  return {
    ...current,
    items: state.items,
    ...(state.conflicts.length > 0 ? { conflicts: state.conflicts } : {}),
    replies: [...replies, replyEntry],
    version,
  };
}

/** Resolves a reply conflict by keeping the original item or adopting the reply value. */
export function resolveReplyConflict(
  current: ReviewResult,
  conflictId: string,
  choice: 'original' | 'reply',
): ReviewResult {
  const conflicts = current.conflicts ?? [];
  const target = conflicts.find((c) => c.id === conflictId);
  if (!target) return current;
  const nextConflicts = conflicts.map((c) => (c.id === conflictId ? { ...c, resolved: true } : c));
  if (choice === 'original' || !target.originalItemId || !target.replyValue) {
    return { ...current, conflicts: nextConflicts };
  }
  const nextValue = target.replyValue;
  const nextItems = current.items.map((item) => {
    if (item.id !== target.originalItemId) return item;
    return {
      ...item,
      label: 'confirmed' as const,
      value: nextValue,
      source: 'reply' as const,
      quote: target.replyQuote ?? nextValue,
      ...(target.replySpan ? { span: target.replySpan } : {}),
    };
  });
  return { ...current, items: nextItems, conflicts: nextConflicts };
}
