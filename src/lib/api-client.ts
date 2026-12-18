/**
 * @module lib/api-client
 * Browser-side client for the serverless API. The only place the UI talks to
 * the network. Masks PII before sending, restores locally, and retries once
 * with an 8 s timeout.
 */
import { maskPii, unmaskProposals } from './pii';
import type { ReviewResponse } from './schemas';

/** Minimal `fetch` signature, injectable in tests. */
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

const DEFAULT_TIMEOUT_MS = 8000;

/** Thrown when the API answers with a non-2xx status. */
export class ApiError extends Error {
  /** HTTP status returned by the API. */
  readonly status: number;

  /** @param status HTTP status returned by the API. */
  constructor(status: number) {
    super(`HTTP ${String(status)}`);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function postOnce(
  text: string,
  fetchFn: FetchLike,
  timeoutMs: number,
): Promise<ReviewResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, timeoutMs);
  try {
    const res = await fetchFn('/api/review', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
      signal: controller.signal,
    });
    if (!res.ok) throw new ApiError(res.status);
    return (await res.json()) as ReviewResponse;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Posts a PII-masked client request to `/api/review` (retrying once on 5xx or
 * network failure) and restores any masked tokens locally in the proposals.
 */
export async function requestReview(
  text: string,
  fetchFn: FetchLike = (input, init) => fetch(input, init),
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<ReviewResponse> {
  const { masked, map } = maskPii(text);
  let res: ReviewResponse;
  try {
    res = await postOnce(masked, fetchFn, timeoutMs);
  } catch (err: unknown) {
    if (err instanceof ApiError && err.status < 500) throw err;
    res = await postOnce(masked, fetchFn, timeoutMs);
  }
  return { source: res.source, proposals: unmaskProposals(res.proposals, map) };
}
