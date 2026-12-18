/**
 * @module hooks/useReply
 * State and actions for Improvement 2 (client-reply round trip):
 * applies a reply via API or local rules, resolves conflicts, and supports undo.
 */
import { useState } from 'react';
import { applyReply, resolveReplyConflict } from '../core/reply';
import { rulesProposals } from '../core/rules';
import type { Proposal, ReviewResult } from '../core/types';
import { requestReview, type FetchLike } from '../lib/api-client';

/** Actions returned by {@link useReply}. */
export interface UseReply {
  readonly replyBusy: boolean;
  readonly canUndoReply: boolean;
  readonly applyClientReply: (replyText: string) => Promise<void>;
  readonly resolveConflict: (conflictId: string, choice: 'original' | 'reply') => void;
  readonly undoReply: () => void;
  readonly clearReplyHistory: () => void;
}

async function fetchReplyProposals(
  text: string,
  fetchFn?: FetchLike,
): Promise<readonly Proposal[]> {
  try {
    const res = await requestReview(text, fetchFn);
    return res.proposals;
  } catch {
    return rulesProposals(text);
  }
}

/** Manages client-reply application, conflict resolution, and one-step reply undo. */
export function useReply(
  current: ReviewResult | null,
  show: (result: ReviewResult) => void,
  fetchFn?: FetchLike,
): UseReply {
  const [replyBusy, setReplyBusy] = useState(false);
  const [beforeReply, setBeforeReply] = useState<ReviewResult | null>(null);
  return {
    replyBusy,
    canUndoReply: beforeReply !== null,
    clearReplyHistory: () => {
      setBeforeReply(null);
    },
    applyClientReply: async (replyText: string): Promise<void> => {
      if (!current) return;
      setReplyBusy(true);
      try {
        const proposals = await fetchReplyProposals(replyText, fetchFn);
        setBeforeReply(current);
        show(applyReply(current, replyText, proposals));
      } finally {
        setReplyBusy(false);
      }
    },
    resolveConflict: (conflictId: string, choice: 'original' | 'reply'): void => {
      if (!current) return;
      show(resolveReplyConflict(current, conflictId, choice));
    },
    undoReply: (): void => {
      if (!beforeReply) return;
      show(beforeReply);
      setBeforeReply(null);
    },
  };
}
