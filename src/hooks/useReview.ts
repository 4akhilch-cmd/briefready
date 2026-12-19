/**
 * @module hooks/useReview
 * State for one review: request → proposals (AI or keyword rules) → checks
 * in `src/core` → user edits, options, and client replies.
 */
import { useRef, useState } from 'react';
import { DECISIONS } from '../core/checklist';
import { replaceItem, removeItem, type ItemEdit } from '../core/edit';
import { buildReview } from '../core/review';
import { rulesProposals } from '../core/rules';
import type { ReviewResult } from '../core/types';
import { requestReview, type FetchLike } from '../lib/api-client';
import {
  clearDraft,
  defaultStorage,
  deleteSavedBrief,
  loadDraft,
  loadSavedBriefs,
  saveDraft,
  upsertSavedBrief,
  type DraftStorage,
  type SavedBriefEntry,
} from '../lib/draft-store';
import { useReply, type UseReply } from './useReply';

/** Where the review is. */
export type ReviewState =
  | { readonly status: 'idle' }
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly result: ReviewResult };

/** What `useReview` returns to components. */
export interface UseReview extends Omit<UseReply, 'clearReplyHistory'> {
  readonly state: ReviewState;
  readonly submit: (text: string) => Promise<void>;
  /** Applies an edit; false when a note is required but missing. */
  readonly edit: (id: string, change: ItemEdit) => boolean;
  readonly remove: (id: string) => void;
  /** Description of the last edit or delete that can be undone. */
  readonly lastChange: string | null;
  /** Restores the items from before the last edit or delete. */
  readonly undo: () => void;
  readonly reset: () => void;
  /** True when a review is saved in this browser. */
  readonly hasSaved: boolean;
  readonly resume: () => void;
  /** Deletes the saved review and returns to the start screen. */
  readonly clearSaved: () => void;
  /** Toggles an option chip for an Unclear item (Improvement 1). */
  readonly toggleOption: (itemId: string, option: string) => void;
  /** Moves a higher-scope option to "Not included". */
  readonly excludeOption: (option: string) => void;
  /** True while an AI upgrade is in flight over the instant rules result. */
  readonly checkingAi: boolean;
  /** Up to 10 saved briefs in this browser. */
  readonly savedBriefs: readonly SavedBriefEntry[];
  /** Opens a saved brief from the local library by id. */
  readonly openSavedBrief: (id: string) => void;
  /** Deletes one saved brief from the local library by id. */
  readonly deleteSaved: (id: string) => void;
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

/** Saved-draft state: latest draft + up to 10 named briefs in localStorage. */
function useDraft(storage: DraftStorage | null) {
  const [saved, setSaved] = useState<ReviewResult | null>(() => loadDraft(storage));
  const [briefs, setBriefs] = useState<SavedBriefEntry[]>(() => loadSavedBriefs(storage));
  const persist = (result: ReviewResult): void => {
    saveDraft(storage, result);
    setSaved(result);
    setBriefs(upsertSavedBrief(storage, result));
  };
  const clear = (): void => {
    clearDraft(storage);
    setSaved(null);
  };
  const removeBrief = (id: string): void => {
    setBriefs(deleteSavedBrief(storage, id));
  };
  return { saved, briefs, persist, clear, removeBrief };
}

/** One step of undo: the items before a change, and what the change was. */
interface UndoEntry {
  readonly label: string;
  readonly items: ReviewResult['items'];
}

/** Describes an item for the undo message. */
function describe(result: ReviewResult, id: string, verb: string): string {
  const item = result.items.find((i) => i.id === id);
  return item ? `${verb} ${DECISIONS[item.decision].title}: ${item.value}` : verb;
}

/** Item edits and deletes, with one-step undo. */
function useItemChanges(state: ReviewState, show: (result: ReviewResult) => void) {
  const [entry, setEntry] = useState<UndoEntry | null>(null);
  const current = state.status === 'ready' ? state.result.items : null;
  const change = (id: string, verb: string, items: ReviewResult['items'] | null): void => {
    if (state.status !== 'ready' || !items) return;
    setEntry({ label: describe(state.result, id, verb), items: state.result.items });
    show({ ...state.result, items });
  };
  return {
    edit: (id: string, itemEdit: ItemEdit): boolean => {
      const items = current ? replaceItem(current, id, itemEdit) : null;
      change(id, 'Edited', items);
      return items !== null;
    },
    remove: (id: string): void => {
      change(id, 'Deleted', current ? removeItem(current, id) : null);
    },
    lastChange: entry?.label ?? null,
    clear: (): void => {
      setEntry(null);
    },
    undo: (): void => {
      if (state.status === 'ready' && entry) show({ ...state.result, items: entry.items });
      setEntry(null);
    },
  };
}

function useOptionActions(state: ReviewState, show: (result: ReviewResult) => void) {
  return {
    toggleOption: (itemId: string, option: string) => {
      if (state.status !== 'ready') return;
      const prev = state.result.selectedOptions ?? {};
      const current = prev[itemId] ?? [];
      const next = current.includes(option)
        ? current.filter((o) => o !== option)
        : [...current, option];
      show({ ...state.result, selectedOptions: { ...prev, [itemId]: next } });
    },
    excludeOption: (option: string) => {
      if (state.status !== 'ready') return;
      const prev = state.result.excludedOptions ?? [];
      show({ ...state.result, excludedOptions: [...new Set([...prev, option])] });
    },
  };
}

/** Options for {@link useReview}; both are injected only in tests. */
export interface UseReviewOptions {
  readonly fetchFn?: FetchLike;
  readonly storage?: DraftStorage | null;
}

function useReviewActions(
  draft: ReturnType<typeof useDraft>,
  clearAll: () => void,
  setState: (s: ReviewState) => void,
  show: (r: ReviewResult) => void,
) {
  const [checkingAi, setCheckingAi] = useState(false);
  const inFlight = useRef(false);
  const reset = (): void => {
    clearAll();
    setState({ status: 'idle' });
  };
  const runSubmit = async (text: string, fetchFn?: FetchLike): Promise<void> => {
    if (inFlight.current) return;
    inFlight.current = true;
    clearAll();
    const trimmed = text.trim();
    show(buildReview({ request: trimmed, proposals: rulesProposals(trimmed), mode: 'rules' }));
    setCheckingAi(true);
    try {
      const res = await fetchReview(trimmed, fetchFn);
      if (res.mode === 'ai') show(res);
    } finally {
      inFlight.current = false;
      setCheckingAi(false);
    }
  };
  return {
    checkingAi,
    reset,
    resume: () => {
      if (draft.saved) setState({ status: 'ready', result: draft.saved });
    },
    clearSaved: () => {
      draft.clear();
      reset();
    },
    runSubmit,
  };
}

/**
 * Manages one request review, the user's edits, options, replies, and saved drafts.
 * @param opts Optional fetch and storage implementations.
 * @returns State plus actions.
 */
export function useReview(opts: UseReviewOptions = {}): UseReview {
  const { fetchFn, storage = defaultStorage() } = opts;
  const [state, setState] = useState<ReviewState>({ status: 'idle' });
  const draft = useDraft(storage);
  const show = (result: ReviewResult): void => {
    setState({ status: 'ready', result });
    draft.persist(result);
  };
  const history = useItemChanges(state, show);
  const options = useOptionActions(state, show);
  const current = state.status === 'ready' ? state.result : null;
  const { clearReplyHistory, ...reply } = useReply(current, show, fetchFn);
  const { runSubmit, ...lifecycle } = useReviewActions(
    draft,
    () => {
      history.clear();
      clearReplyHistory();
    },
    setState,
    show,
  );
  return {
    state,
    hasSaved: draft.saved !== null,
    savedBriefs: draft.briefs,
    openSavedBrief: (id: string) => {
      const found = draft.briefs.find((b) => b.id === id);
      if (found) setState({ status: 'ready', result: found.result });
    },
    deleteSaved: draft.removeBrief,
    ...history,
    ...options,
    ...reply,
    ...lifecycle,
    submit: (text: string) => runSubmit(text, fetchFn),
  };
}
