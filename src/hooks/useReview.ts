/**
 * @module hooks/useReview
 * State for one review: request → proposals (AI or keyword rules) → checks
 * in `src/core` → user edits. Components never call the network themselves.
 */
import { useState } from 'react';
import { replaceItem, removeItem, type ItemEdit } from '../core/edit';
import { buildReview } from '../core/review';
import { rulesProposals } from '../core/rules';
import type { ReviewResult } from '../core/types';
import { requestReview, type FetchLike } from '../lib/api-client';
import {
  clearDraft,
  defaultStorage,
  loadDraft,
  saveDraft,
  type DraftStorage,
} from '../lib/draft-store';

/** Where the review is. */
export type ReviewState =
  | { readonly status: 'idle' }
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly result: ReviewResult };

/** What `useReview` returns to components. */
export interface UseReview {
  readonly state: ReviewState;
  readonly submit: (text: string) => Promise<void>;
  /** Applies an edit; false when a note is required but missing. */
  readonly edit: (id: string, change: ItemEdit) => boolean;
  readonly remove: (id: string) => void;
  readonly reset: () => void;
  /** True when a review is saved in this browser. */
  readonly hasSaved: boolean;
  readonly resume: () => void;
  /** Deletes the saved review and returns to the start screen. */
  readonly clearSaved: () => void;
}

/** Gets proposals from the API, or from local keyword rules if the network fails. */
async function fetchReview(text: string, fetchFn?: FetchLike): Promise<ReviewResult> {
  try {
    const res = await requestReview(text, fetchFn);
    return buildReview({
      request: text,
      proposals: res.proposals,
      mode: res.source === 'ai' ? 'ai' : 'rules',
    });
  } catch {
    return buildReview({ request: text, proposals: rulesProposals(text), mode: 'rules' });
  }
}

/** Saved-draft state: what is stored, plus save and clear actions. */
function useDraft(storage: DraftStorage | null) {
  const [saved, setSaved] = useState<ReviewResult | null>(() => loadDraft(storage));
  const persist = (result: ReviewResult): void => {
    saveDraft(storage, result);
    setSaved(result);
  };
  const clear = (): void => {
    clearDraft(storage);
    setSaved(null);
  };
  return { saved, persist, clear };
}

/** Options for {@link useReview}; both are injected only in tests. */
export interface UseReviewOptions {
  readonly fetchFn?: FetchLike;
  readonly storage?: DraftStorage | null;
}

/**
 * Manages one request review, the user's edits, and the browser-saved draft.
 * @param options Optional fetch and storage implementations.
 * @returns State plus actions.
 */
export function useReview({
  fetchFn,
  storage = defaultStorage(),
}: UseReviewOptions = {}): UseReview {
  const [state, setState] = useState<ReviewState>({ status: 'idle' });
  const draft = useDraft(storage);
  const show = (result: ReviewResult): void => {
    setState({ status: 'ready', result });
    draft.persist(result);
  };
  const update = (items: ReviewResult['items']): void => {
    if (state.status === 'ready') show({ ...state.result, items });
  };
  return {
    state,
    hasSaved: draft.saved !== null,
    submit: async (text: string): Promise<void> => {
      setState({ status: 'loading' });
      show(await fetchReview(text.trim(), fetchFn));
    },
    edit: (id, change) => {
      const items = state.status === 'ready' ? replaceItem(state.result.items, id, change) : null;
      if (items) update(items);
      return items !== null;
    },
    remove: (id) => {
      if (state.status === 'ready') update(removeItem(state.result.items, id));
    },
    reset: () => {
      setState({ status: 'idle' });
    },
    resume: () => {
      if (draft.saved) setState({ status: 'ready', result: draft.saved });
    },
    clearSaved: () => {
      draft.clear();
      setState({ status: 'idle' });
    },
  };
}
