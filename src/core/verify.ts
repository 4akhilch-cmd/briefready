/**
 * @module core/verify
 * The three checks that have final authority over model proposals:
 * A) quote must exist in the request, B) vague-only values cannot be
 * Confirmed, C) negation → Excluded, hedge/undecided → Unclear.
 * Also handles relative dates, approximate budgets, and multi-clause negation splits.
 */
import { classifyContext, isApproximateBudget, isRelativeDate } from './context';
import { findAllQuotes, findQuote } from './text';
import type { CaughtAssumption, DecisionId, Label, Proposal, ReviewItem, Span } from './types';
import { isVagueOnly, stripLeadingVague, vagueFamilyFor } from './vague';

/** Output of verification: items that survived plus everything caught. */
export interface Verified {
  readonly items: ReviewItem[];
  readonly caught: CaughtAssumption[];
}

interface Decision {
  readonly label: Label;
  readonly reason?: string;
  readonly approximate?: boolean;
  readonly valueOverride?: string;
  readonly decisionOverride?: DecisionId;
}

const QUOTE_NOT_FOUND = 'quote not found in the client message';

/** Reason given when tentative wording ("maybe") makes an item Unclear. */
export const HEDGE_REASON = 'tentative wording (maybe / if possible)';

/** Reason given for relative dates ("next friday", "in 2 weeks"). */
export const RELATIVE_DATE_REASON = 'relative date: confirm the exact date';

/** Reason given for approximate budgets ("around 20k"). */
export const APPROX_BUDGET_REASON = 'approximate: confirm the cap';

const CLAUSE_SPLIT = /[,.;]|\b(?:just|only|but|instead)\b/i;

function formatApproximateBudget(quote: string): string {
  const m = /([₹$€£])?\s?(\d[\d,.]*(?:\s?(?:k|lakhs?))?)/i.exec(quote);
  if (!m?.[2]) return `≈ ${quote.trim()} (approximate)`;
  const currency = m[1] ?? '₹';
  return `≈ ${currency}${m[2].trim()} (approximate)`;
}

function decideByContext(request: string, span: Span): Decision | null {
  const context = classifyContext(request, span);
  if (context === 'undecided') return { label: 'unclear', reason: 'undecided: confirm later' };
  if (context === 'negated') {
    return { label: 'excluded', reason: 'client said they do not want this' };
  }
  if (context === 'hedged') return { label: 'unclear', reason: HEDGE_REASON };
  return null;
}

function decideVague(proposal: Proposal): Decision | null {
  if (!isVagueOnly(proposal.value)) return null;
  const family = vagueFamilyFor(proposal.value);
  const decisionOverride = family && family !== proposal.decision ? family : undefined;
  if (proposal.label !== 'confirmed' && !decisionOverride) return null;
  return {
    label: 'unclear',
    reason: 'vague wording with no concrete detail',
    ...(decisionOverride ? { decisionOverride } : {}),
  };
}

/** Applies checks B and C to a proposal whose quote was found. */
export function decideLabel(request: string, proposal: Proposal, span: Span): Decision {
  const byContext = decideByContext(request, span);
  if (byContext) return byContext;
  const quote = request.slice(span.start, span.end);
  if (proposal.decision === 'deadline' && isRelativeDate(quote)) {
    return { label: 'unclear', reason: RELATIVE_DATE_REASON };
  }
  const byVague = decideVague(proposal);
  if (byVague) return byVague;
  if (proposal.decision === 'deliverable') {
    const cleaned = stripLeadingVague(proposal.value);
    return {
      label: 'confirmed',
      ...(cleaned !== proposal.value ? { valueOverride: cleaned } : {}),
    };
  }
  if (
    proposal.decision === 'budget' &&
    proposal.label === 'confirmed' &&
    isApproximateBudget(request, span)
  ) {
    return {
      label: 'confirmed',
      approximate: true,
      reason: APPROX_BUDGET_REASON,
      valueOverride: formatApproximateBudget(quote),
    };
  }
  return { label: proposal.label };
}

/** Splits an AI proposal whose quote spans a negated clause and a positive clause. */
function expandProposals(request: string, proposals: readonly Proposal[]): Proposal[] {
  const out: Proposal[] = [];
  for (const p of proposals) {
    if (!CLAUSE_SPLIT.test(p.quote)) {
      out.push(p);
      continue;
    }
    const parts = p.quote
      .split(CLAUSE_SPLIT)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);
    if (parts.length < 2) {
      out.push(p);
      continue;
    }
    const spans = parts.map((part) => findQuote(request, part));
    const contexts = spans.map((sp) => (sp ? classifyContext(request, sp) : 'plain'));
    if (contexts.includes('negated') && contexts.includes('plain')) {
      parts.forEach((part) => {
        out.push({ decision: p.decision, label: p.label, value: part, quote: part });
      });
    } else {
      out.push(p);
    }
  }
  return out;
}

function spansOverlap(a: Span, b: Span): boolean {
  return a.start < b.end && b.start < a.end;
}

/** Runs all three checks over the proposals, in order, dropping duplicates. */
export function verifyProposals(request: string, proposals: readonly Proposal[]): Verified {
  const items: ReviewItem[] = [];
  const caught: CaughtAssumption[] = [];
  const usedByDecision = new Map<DecisionId, Span[]>();
  const expanded = expandProposals(request, proposals);
  expanded.forEach((proposal, index) => {
    const candidates = findAllQuotes(request, proposal.quote);
    if (candidates.length === 0) {
      caught.push({ ...pick(proposal), kind: 'dropped', reason: QUOTE_NOT_FOUND });
      return;
    }
    const used = usedByDecision.get(proposal.decision) ?? [];
    const span = candidates.find((c) => !used.some((u) => spansOverlap(u, c)));
    if (!span) return;
    const decided = decideLabel(request, proposal, span);
    const decision = decided.decisionOverride ?? proposal.decision;
    const targetUsed = usedByDecision.get(decision) ?? [];
    if (targetUsed.some((u) => spansOverlap(u, span))) return;
    usedByDecision.set(decision, [...targetUsed, span]);
    const quote = request.slice(span.start, span.end);
    items.push(
      toItem({ proposal, decision, decided, span, quote, id: `${decision}-${String(index)}` }),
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
  readonly decision: DecisionId;
  readonly decided: Decision;
  readonly span: Span;
  readonly quote: string;
  readonly id: string;
}

function toItem({ proposal, decision, decided, span, quote, id }: ItemParts): ReviewItem {
  const base: ReviewItem = {
    id,
    decision,
    label: decided.label,
    value: (decided.valueOverride ?? proposal.value).trim(),
    quote,
    span,
    source: 'request',
  };
  return {
    ...base,
    ...(decided.reason ? { reason: decided.reason } : {}),
    ...(decided.approximate ? { approximate: true } : {}),
  };
}
