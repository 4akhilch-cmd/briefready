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

/** Storage key for the multi-brief library (up to 10 saved briefs). */
export const DRAFT_LIST_KEY = 'briefready.drafts.v1';

const MAX_SAVED_BRIEFS = 10;

/** One named brief stored locally in the browser. */
export interface SavedBriefEntry {
  readonly id: string;
  readonly name: string;
  readonly result: ReviewResult;
}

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
  superseded: z.boolean().optional(),
  approximate: z.boolean().optional(),
  source: z.enum(['request', 'reply', 'user']).optional(),
  replyIndex: z.number().int().min(0).optional(),
});

const CaughtSchema = z.object({
  decision: DecisionSchema,
  value: z.string(),
  quote: z.string(),
  kind: z.enum(['dropped', 'downgraded']),
  reason: z.string(),
  span: SpanSchema.optional(),
});

const ConflictSchema = z.object({
  id: z.string(),
  kind: z.enum([
    'style-budget',
    'page-count',
    'scope-complexity',
    'budget-scope',
    'deadline',
    'reply',
  ]),
  decision: DecisionSchema,
  message: z.string(),
  quotes: z.tuple([z.string(), z.string()]),
  spans: z.tuple([SpanSchema, SpanSchema]).optional(),
  question: z.string(),
  originalItemId: z.string().optional(),
  replyValue: z.string().optional(),
  replyQuote: z.string().optional(),
  replySpan: SpanSchema.optional(),
  resolved: z.boolean().optional(),
});

const IgnoredLineSchema = z.object({
  sender: z.string(),
  text: z.string(),
  span: SpanSchema,
});

const ClientReplySchema = z.object({
  text: z.string(),
  version: z.number().int().min(1),
  changes: z.array(z.string()),
  unmatched: z.array(z.string()),
});

const ResultSchema = z.object({
  request: z.string(),
  projectType: z.enum(['web', 'general']),
  mode: z.enum(['ai', 'rules']),
  items: z.array(ItemSchema),
  caught: z.array(CaughtSchema),
  proposed: z.number().int().min(0).optional(),
  conflicts: z.array(ConflictSchema).optional(),
  ignoredLines: z.array(IgnoredLineSchema).optional(),
  replies: z.array(ClientReplySchema).optional(),
  version: z.number().int().min(1).optional(),
  selectedOptions: z.record(z.string(), z.array(z.string())).optional(),
  excludedOptions: z.array(z.string()).optional(),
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

const SavedListSchema = z.array(
  z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    result: ResultSchema,
  }),
);

function briefName(result: ReviewResult): string {
  const deliv = result.items.find(
    (i) => i.decision === 'deliverable' && i.label === 'confirmed' && !i.superseded,
  );
  const raw = deliv?.value ?? result.request.replace(/\s+/g, ' ').trim();
  return raw.slice(0, 48) || 'Untitled brief';
}

function briefId(request: string): string {
  let hash = 0;
  for (let i = 0; i < request.length; i += 1) {
    hash = (hash * 31 + request.charCodeAt(i)) | 0;
  }
  return `b-${Math.abs(hash).toString(36)}`;
}

/** Loads up to 10 saved briefs from localStorage; returns empty array on corrupt data. */
export function loadSavedBriefs(storage: DraftStorage | null): SavedBriefEntry[] {
  try {
    const raw = storage?.getItem(DRAFT_LIST_KEY);
    if (!raw) return [];
    const parsed = SavedListSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data.slice(0, MAX_SAVED_BRIEFS) : [];
  } catch {
    return [];
  }
}

/** Inserts or updates a brief in the local library (capped at 10 entries, newest first). */
export function upsertSavedBrief(
  storage: DraftStorage | null,
  result: ReviewResult,
): SavedBriefEntry[] {
  const id = briefId(result.request);
  const entry: SavedBriefEntry = { id, name: briefName(result), result };
  const next = [entry, ...loadSavedBriefs(storage).filter((e) => e.id !== id)].slice(
    0,
    MAX_SAVED_BRIEFS,
  );
  try {
    storage?.setItem(DRAFT_LIST_KEY, JSON.stringify(next));
  } catch {
    /* Ignore storage quota errors. */
  }
  return next;
}

/** Removes one saved brief by id from the local library. */
export function deleteSavedBrief(storage: DraftStorage | null, id: string): SavedBriefEntry[] {
  const next = loadSavedBriefs(storage).filter((e) => e.id !== id);
  try {
    storage?.setItem(DRAFT_LIST_KEY, JSON.stringify(next));
  } catch {
    /* Ignore storage errors. */
  }
  return next;
}
