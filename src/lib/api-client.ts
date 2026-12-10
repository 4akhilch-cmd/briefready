/**
 * @module lib/api-client
 * Browser-side client for the serverless API. The only place the UI talks to
 * the network, so components and hooks stay easy to test.
 */
import type { ReviewResponse } from './schemas';

/** Minimal `fetch` signature, injectable in tests. */
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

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

/**
 * Posts a client request to `/api/review` and returns the model's proposals.
 * @param text The pasted client request (validated again on the server).
 * @param fetchFn Fetch implementation; defaults to the browser's `fetch`.
 * @returns Proposals and whether they came from the AI or the keyword rules.
 */
export async function requestReview(
  text: string,
  fetchFn: FetchLike = (input, init) => fetch(input, init),
): Promise<ReviewResponse> {
  const res = await fetchFn('/api/review', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
  if (!res.ok) throw new ApiError(res.status);
  return (await res.json()) as ReviewResponse;
}
