/**
 * @module core/signoff
 * Improvement 3: one-page sign-off summary. Every line is traced to a [Quote],
 * [Reply], or [User-noted] source; gates Print / Save as PDF until all open
 * decisions and conflicts are resolved.
 */
import { buildBrief } from './brief';
import { DECISIONS } from './checklist';
import type { Conflict, ReviewItem, ReviewResult, Span } from './types';

/** Evidence badge shown next to every sign-off line. */
export type SourceBadge = '[Quote]' | '[Reply]' | '[User-noted]' | '[Untraced]';

/** One traced line in the sign-off summary. */
export interface SignOffLine {
  readonly id: string;
  readonly decisionTitle: string;
  readonly value: string;
  readonly badge: SourceBadge;
  readonly evidence: string;
  readonly span?: Span;
  readonly traced: boolean;
}

/** Full structured sign-off summary with gate status and traceability counts. */
export interface SignOffSummary {
  readonly projectTitle: string;
  readonly version: number;
  readonly date: string;
  readonly confirmed: readonly SignOffLine[];
  readonly deliverables: readonly string[];
  readonly notIncluded: readonly SignOffLine[];
  readonly maybeLater: readonly SignOffLine[];
  readonly open: readonly { readonly title: string; readonly detail: string }[];
  readonly activeConflicts: readonly Conflict[];
  readonly blockerCount: number;
  readonly ready: boolean;
  readonly totalLines: number;
  readonly tracedLines: number;
  readonly untracedLines: number;
  readonly footerText: string;
}

function evidenceFor(item: ReviewItem): { badge: SourceBadge; evidence: string; traced: boolean } {
  if (item.userNote) return { badge: '[User-noted]', evidence: item.userNote, traced: true };
  if (item.quote) {
    return {
      badge: item.source === 'reply' ? '[Reply]' : '[Quote]',
      evidence: item.quote,
      traced: true,
    };
  }
  return { badge: '[Untraced]', evidence: '', traced: false };
}

function toLine(item: ReviewItem): SignOffLine {
  const { badge, evidence, traced } = evidenceFor(item);
  return {
    id: item.id,
    decisionTitle: DECISIONS[item.decision].title,
    value: item.value,
    badge,
    evidence,
    ...(item.span ? { span: item.span } : {}),
    traced,
  };
}

function excludedOptionLine(option: string, idx: number): SignOffLine {
  return {
    id: `excluded-opt-${String(idx)}`,
    decisionTitle: 'Out of scope',
    value: option,
    badge: '[User-noted]',
    evidence: 'Marked Not included by builder',
    traced: true,
  };
}

/** Builds the one-page sign-off summary and computes traceability + gate counts. */
export function buildSignOff(
  result: ReviewResult,
  dateStr: string = new Date().toISOString().slice(0, 10),
): SignOffSummary {
  const brief = buildBrief(result);
  const confirmed = brief.confirmed.map(toLine);
  const notIncluded = [
    ...brief.excluded.map(toLine),
    ...brief.excludedOptions.map(excludedOptionLine),
  ];
  const maybeLater = brief.maybeLater.map(toLine);
  const activeConflicts = (result.conflicts ?? []).filter((c) => !c.resolved);
  const blockerCount = brief.open.length + activeConflicts.length;
  const allLines = [...confirmed, ...notIncluded, ...maybeLater];
  const tracedLines = allLines.filter((l) => l.traced).length;
  const untracedLines = allLines.length - tracedLines;
  const firstDeliv = brief.deliverables[0] ?? 'Project brief';

  return {
    projectTitle: firstDeliv,
    version: result.version ?? 1,
    date: dateStr,
    confirmed,
    deliverables: brief.deliverables,
    notIncluded,
    maybeLater,
    open: brief.open,
    activeConflicts,
    blockerCount,
    ready: blockerCount === 0,
    totalLines: allLines.length,
    tracedLines,
    untracedLines,
    footerText: `Lines: ${String(allLines.length)} · traced: ${String(tracedLines)} · untraced: ${String(untracedLines)}`,
  };
}
