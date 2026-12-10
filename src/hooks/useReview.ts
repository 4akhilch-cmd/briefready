/**
 * @module hooks/useReview
 * State for one review: request → proposals (AI or keyword rules) → checks
 * in `src/core` → user edits. Components never call the network themselves.
 */
import { useCallback, useState } from 'react';
import { replaceItem, removeItem, type ItemEdit } from '../core/edit';
import { buildReview } from '../core/review';
import { rulesProposals } from '../core/rules';
import type { ReviewResult } from '../core/types';
import { requestReview, type FetchLike } from '../lib/api-client';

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

/**
 * Manages one request review and the user's edits to it.
 * @param fetchFn Optional fetch implementation, injected in tests.
 * @returns State plus actions.
 */
export function useReview(fetchFn?: FetchLike): UseReview {
  const [state, setState] = useState<ReviewState>({ status: 'idle' });

  const submit = useCallback(
    async (text: string): Promise<void> => {
      setState({ status: 'loading' });
      setState({ status: 'ready', result: await fetchReview(text.trim(), fetchFn) });
    },
    [fetchFn],
  );

  const edit = (id: string, change: ItemEdit): boolean => {
    if (state.status !== 'ready') return false;
    const items = replaceItem(state.result.items, id, change);
    if (!items) return false;
    setState({ status: 'ready', result: { ...state.result, items } });
    return true;
  };

  const remove = (id: string): void => {
    if (state.status !== 'ready') return;
    setState({
      status: 'ready',
      result: { ...state.result, items: removeItem(state.result.items, id) },
    });
  };

  const reset = (): void => {
    setState({ status: 'idle' });
  };

  return { state, submit, edit, remove, reset };
}
