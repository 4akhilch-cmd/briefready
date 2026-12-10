/**
 * @module api/review
 * POST `/api/review` — asks Gemini to PROPOSE brief items as JSON. It never
 * decides labels: the browser runs the quote / vague / negation checks from
 * `src/core`. On any AI failure it returns keyword-rule proposals instead.
 */
import { API } from '../src/config';
import { rulesProposals } from '../src/core/rules';
import type { Proposal } from '../src/core/types';
import type { TtlLruCache } from '../src/lib/cache';
import {
  classifyFallbackReason,
  createGeminiClient,
  logAiFallback,
  type GeminiClient,
} from '../src/lib/gemini';
import { createPostHandler, type ApiHandler } from '../src/lib/http';
import { buildUserPrompt, REVIEW_TASK } from '../src/lib/prompts';
import type { SlidingWindowRateLimiter } from '../src/lib/ratelimit';
import { sanitiseModelText } from '../src/lib/sanitise';
import {
  REVIEW_GEMINI_SCHEMA,
  ReviewModelOutputSchema,
  ReviewRequestSchema,
  type ReviewRequest,
  type ReviewResponse,
} from '../src/lib/schemas';

/** Injectable dependencies for testing `/api/review`. */
export interface ReviewHandlerDeps {
  readonly getClient?: () => GeminiClient | null;
  readonly cache?: TtlLruCache<ReviewResponse>;
  readonly rateLimiter?: SlidingWindowRateLimiter;
}

/** Keyword-rule proposals, used whenever the AI path fails. */
function fallback(
  input: ReviewRequest,
  reason: Parameters<typeof logAiFallback>[1],
): ReviewResponse {
  logAiFallback('review', reason);
  return { source: 'fallback', proposals: rulesProposals(input.text) };
}

/** Strips any markup the model echoed back and drops empty items. */
function cleanProposals(items: readonly Proposal[]): Proposal[] {
  return items
    .map((p) => ({
      ...p,
      value: sanitiseModelText(p.value, API.maxQuoteChars),
      quote: sanitiseModelText(p.quote, API.maxQuoteChars),
    }))
    .filter((p) => p.value.length > 0 && p.quote.length > 0);
}

/** Executes one `/api/review` call with keyword-rule fallback. */
async function executeReview(
  input: ReviewRequest,
  client: GeminiClient | null,
): Promise<ReviewResponse> {
  if (!client) return fallback(input, 'no_key');
  try {
    const prompt = buildUserPrompt(REVIEW_TASK, input.text);
    const out = await client.generateJson(prompt, REVIEW_GEMINI_SCHEMA, ReviewModelOutputSchema);
    const proposals = cleanProposals(out.items);
    return proposals.length > 0 ? { source: 'ai', proposals } : fallback(input, 'schema');
  } catch (error: unknown) {
    return fallback(input, classifyFallbackReason(error));
  }
}

/** Creates the `/api/review` HTTP handler. */
export function createReviewHandler(deps: ReviewHandlerDeps = {}): ApiHandler {
  const getClient = deps.getClient ?? (() => createGeminiClient());
  return createPostHandler<ReviewRequest, ReviewResponse>({
    namespace: 'review',
    schema: ReviewRequestSchema,
    ...(deps.cache ? { cache: deps.cache } : {}),
    ...(deps.rateLimiter ? { rateLimiter: deps.rateLimiter } : {}),
    handler: (input) => executeReview(input, getClient()),
  });
}

export default createReviewHandler();
