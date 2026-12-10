/**
 * @module core/vague
 * Vague-word check: values made only of subjective or filler words cannot be
 * Confirmed, and vague phrases in the request become Unclear items.
 */
import { findQuote, words } from './text';
import type { DecisionId, Span } from './types';

/** A vague phrase family with the decision it usually concerns. */
interface VagueFamily {
  readonly decision: DecisionId;
  readonly reason: string;
  readonly phrases: readonly string[];
}

/** Vague phrases, longest first inside each family so the fullest match wins. */
export const VAGUE_FAMILIES: readonly VagueFamily[] = [
  {
    decision: 'deadline',
    reason: 'timing word with no date',
    phrases: [
      'as soon as possible',
      'very quickly',
      'quickly',
      'asap',
      'urgent',
      'urgently',
      'soon',
      'fast',
      'quick',
      'jaldi se',
      'jaldi',
      'turant',
    ],
  },
  {
    decision: 'revisions',
    reason: 'no number of rounds',
    phrases: [
      'unlimited revisions',
      'unlimited changes',
      'few changes',
      'some changes',
      'minor changes',
      'small changes',
    ],
  },
  {
    decision: 'style',
    reason: 'style word with no example',
    phrases: [
      'user friendly',
      'eye catching',
      'modern',
      'sleek',
      'clean',
      'simple',
      'nice',
      'beautiful',
      'professional',
      'attractive',
      'stylish',
      'premium',
      'cool',
      'good looking',
      'minimal',
      'fancy',
      'accha sa',
      'sundar',
      'badhiya',
      'mast',
    ],
  },
  {
    decision: 'budget',
    reason: 'budget word with no amount',
    phrases: [
      'low budget',
      'reasonable',
      'affordable',
      'cheap',
      'budget friendly',
      'not too expensive',
      'sasta',
      'kam budget',
    ],
  },
];

const FILLER = new Set([
  'a',
  'an',
  'the',
  'and',
  'very',
  'really',
  'super',
  'more',
  'bit',
  'quite',
  'look',
  'looking',
  'design',
  'style',
  'feel',
  'it',
  'should',
  'be',
  'is',
  'possible',
  'as',
  'deadline',
  'delivery',
  'timeline',
]);

const VAGUE_WORDS = new Set(VAGUE_FAMILIES.flatMap((f) => f.phrases.flatMap((p) => words(p))));

/** True when every meaningful word of `value` is vague (e.g. "very modern", "ASAP"). */
export function isVagueOnly(value: string): boolean {
  const meaningful = words(value).filter((w) => !FILLER.has(w));
  return meaningful.length > 0 && meaningful.every((w) => VAGUE_WORDS.has(w));
}

/** A vague phrase found in the request. */
export interface VagueHit {
  readonly decision: DecisionId;
  readonly phrase: string;
  readonly reason: string;
  readonly span: Span;
}

/** Finds the first vague phrase per family in the request. */
export function findVagueTerms(request: string): VagueHit[] {
  const hits: VagueHit[] = [];
  for (const family of VAGUE_FAMILIES) {
    const hit = firstHit(request, family);
    if (hit) hits.push(hit);
  }
  return hits;
}

function firstHit(request: string, family: VagueFamily): VagueHit | null {
  for (const phrase of family.phrases) {
    const span = findQuote(request, phrase);
    if (span) {
      return {
        decision: family.decision,
        phrase: request.slice(span.start, span.end),
        reason: family.reason,
        span,
      };
    }
  }
  return null;
}
