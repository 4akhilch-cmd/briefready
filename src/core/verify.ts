/**
 * @module core/verify
 * The three checks that have final authority over model proposals:
 * A) quote must exist in the request, B) vague-only values cannot be
 * Confirmed, C) negation → Excluded, hedge → Unclear.
 */
import { classifyContext } from './context';
import { findQuote } from './text';
import type { CaughtAssumption, Label, Proposal, ReviewItem, Span } from './types';
import { isVagueOnly } from './vague';

/** Output of verification: items that survived plus everything caught. */
export interface Verified {
  readonly items: ReviewItem[];
  readonly caught: CaughtAssumption[];
}

interface Decision {
  readonly label: Label;
  readonly reason?: string;
}

const QUOTE_NOT_FOUND = 'quote not found in the client message';

/** Reason given when tentative wording ("maybe") makes an item Unclear. */
export const HEDGE_REASON = 'tentative wording (maybe / if possible)';

/** Applies checks B and C to a proposal whose quote was found. */
export function decideLabel(request: string, proposal: Proposal, span: Span): Decision {
  const context = classifyContext(request, span);
  if (context === 'negated')
    return { label: 'excluded', reason: 'client said they do not want this' };
  if (context === 'hedged') return { label: 'unclear', reason: HEDGE_REASON };
  if (proposal.label === 'confirmed' && isVagueOnly(proposal.value)) {
    return { label: 'unclear', reason: 'vague wording with no concrete detail' };
  }
  return { label: proposal.label };
}

/** Runs all three checks over the proposals, in order, dropping duplicates. */
export function verifyProposals(request: string, proposals: readonly Proposal[]): Verified {
  const items: ReviewItem[] = [];
  const caught: CaughtAssumption[] = [];
  const seen = new Set<string>();
  proposals.forEach((proposal, index) => {
    const span = findQuote(request, proposal.quote);
    if (!span) {
      caught.push({ ...pick(proposal), kind: 'dropped', reason: QUOTE_NOT_FOUND });
      return;
    }
    const key = `${proposal.decision}:${String(span.start)}:${String(span.end)}`;
    if (seen.has(key)) return;
    seen.add(key);
    const decided = decideLabel(request, proposal, span);
    const quote = request.slice(span.start, span.end);
    items.push(
      toItem({ proposal, decided, span, quote, id: `${proposal.decision}-${String(index)}` }),
    );
    if (decided.label !== proposal.label && decided.reason) {
      caught.push({ ...pick(proposal), quote, span, kind: 'downgraded', reason: decided.reason });
    }
  });
  return { items, caught };
}

function pick(p: Proposal): Pick<CaughtAssumption, 'decision' | 'value' | 'quote'> {
  return { decision: p.decision, value: p.value, quote: p.quote };
}

interface ItemParts {
  readonly proposal: Proposal;
  readonly decided: Decision;
  readonly span: Span;
  readonly quote: string;
  readonly id: string;
}

function toItem({ proposal, decided, span, quote, id }: ItemParts): ReviewItem {
  const base = {
    id,
    decision: proposal.decision,
    label: decided.label,
    value: proposal.value.trim(),
    quote,
    span,
  };
  return decided.reason ? { ...base, reason: decided.reason } : base;
}
