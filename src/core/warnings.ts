/**
 * @module core/warnings
 * Plain-language warnings about the request itself (Round 1 plan, edge cases).
 */
import { settledCount } from './review';
import type { ReviewResult } from './types';

/** Warning texts, exported for tests and the UI. */
export const WARNINGS = {
  noDeliverable: 'No deliverable found: the client never says what should be made. Ask that first.',
  lowDetail:
    'Very little detail: almost every decision is still open. Send the questions before quoting a price or a date.',
} as const;

/** Warnings for one review, most important first. */
export function reviewWarnings(result: Pick<ReviewResult, 'items' | 'projectType'>): string[] {
  const warnings: string[] = [];
  const hasDeliverable = result.items.some(
    (i) => i.decision === 'deliverable' && (i.label === 'confirmed' || i.label === 'unclear'),
  );
  if (!hasDeliverable) warnings.push(WARNINGS.noDeliverable);
  if (settledCount(result).settled <= 1) warnings.push(WARNINGS.lowDetail);
  return warnings;
}
