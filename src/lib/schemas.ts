/**
 * @module lib/schemas
 * Shared request/response types and zod schemas for `/api/review`.
 */
import { Type, type Schema } from '@google/genai';
import { z } from 'zod';
import { API } from '../config';
import type { DecisionId, Proposal } from '../core/types';

/** Whether proposals came from Gemini or the keyword rules. */
export type ResponseSource = 'ai' | 'fallback';

/** Every decision id the model may use. */
export const DECISION_IDS = [
  'deliverable',
  'features',
  'pages',
  'content',
  'deadline',
  'budget',
  'hosting',
  'style',
  'revisions',
  'done',
] as const satisfies readonly DecisionId[];

/** Request body for `/api/review`. Unknown fields are rejected. */
export const ReviewRequestSchema = z.strictObject({
  text: z.string().trim().min(API.minRequestChars).max(API.maxUserInputChars),
});

/** Parsed `/api/review` request. */
export type ReviewRequest = z.infer<typeof ReviewRequestSchema>;

const ProposalSchema = z.object({
  decision: z.enum(DECISION_IDS),
  label: z.enum(['confirmed', 'unclear']),
  value: z.string().min(1).max(API.maxQuoteChars),
  quote: z.string().min(1).max(API.maxQuoteChars),
});

/** Schema the model's JSON must match. */
export const ReviewModelOutputSchema = z.object({
  items: z.array(ProposalSchema).max(API.maxProposals),
});

/** `/api/review` response: unverified proposals; the browser runs the checks. */
export interface ReviewResponse {
  readonly source: ResponseSource;
  readonly proposals: readonly Proposal[];
}

/** Gemini response schema matching {@link ReviewModelOutputSchema}. */
export const REVIEW_GEMINI_SCHEMA: Schema = {
  type: Type.OBJECT,
  required: ['items'],
  properties: {
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['decision', 'label', 'value', 'quote'],
        properties: {
          decision: { type: Type.STRING, enum: [...DECISION_IDS] },
          label: { type: Type.STRING, enum: ['confirmed', 'unclear'] },
          value: { type: Type.STRING },
          quote: { type: Type.STRING },
        },
      },
    },
  },
};
