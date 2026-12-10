/**
 * @module lib/draft-store
 * Keeps the last review in this browser only (localStorage), so a user can
 * come back to it. Nothing leaves the device. Stored data is re-validated on
 * load because anything in localStorage is untrusted.
 */
import { z } from 'zod';
import type { ReviewResult } from '../core/types';
import { DECISION_IDS } from './schemas';

/** Storage key; bump the version if the stored shape changes. */
export const DRAFT_KEY = 'briefready.draft.v1';

/** Minimal storage interface (window.localStorage in the browser). */
export type DraftStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const SpanSchema = z.object({ start: z.number().int().min(0), end: z.number().int().min(0) });
const DecisionSchema = z.enum(DECISION_IDS);

const ItemSchema = z.object({
  id: z.string(),
  decision: DecisionSchema,
  label: z.enum(['confirmed', 'unclear', 'missing', 'excluded']),
  value: z.string(),
  quote: z.string().optional(),
  span: SpanSchema.optional(),
  reason: z.string().optional(),
  userNote: z.string().optional(),
});

const CaughtSchema = z.object({
  decision: DecisionSchema,
  value: z.string(),
  quote: z.string(),
  kind: z.enum(['dropped', 'downgraded']),
  reason: z.string(),
  span: SpanSchema.optional(),
});

const ResultSchema = z.object({
  request: z.string(),
  projectType: z.enum(['web', 'general']),
  mode: z.enum(['ai', 'rules']),
  items: z.array(ItemSchema),
  caught: z.array(CaughtSchema),
  proposed: z.number().int().min(0).optional(),
});

/** Browser storage if available (private mode or SSR may block it). */
export function defaultStorage(): DraftStorage | null {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

/** Saves the review; storage errors (quota, privacy mode) are ignored. */
export function saveDraft(storage: DraftStorage | null, result: ReviewResult): void {
  try {
    storage?.setItem(DRAFT_KEY, JSON.stringify(result));
  } catch {
    /* Saving is a convenience; the review keeps working without it. */
  }
}

/** Loads a saved review, or null when none is stored or it is invalid. */
export function loadDraft(storage: DraftStorage | null): ReviewResult | null {
  try {
    const raw = storage?.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = ResultSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** Deletes the saved review. */
export function clearDraft(storage: DraftStorage | null): void {
  try {
    storage?.removeItem(DRAFT_KEY);
  } catch {
    /* Nothing to clear if storage is unavailable. */
  }
}
