/**
 * @module lib/pii
 * Masks sensitive personal identifiers (phone numbers, emails, UPI IDs,
 * Aadhaar, PAN) before sending client text to Gemini, then restores them
 * locally in returned proposals so quotes still match the original text.
 */
import type { Proposal } from '../core/types';

/** Masked text plus token map for local restoration. */
export interface MaskedText {
  readonly masked: string;
  readonly map: ReadonlyMap<string, string>;
}

const PII_PATTERNS: readonly { readonly tag: string; readonly regex: RegExp }[] = [
  { tag: 'EMAIL', regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi },
  {
    tag: 'UPI',
    regex: /\b[a-z0-9._-]{2,}@(?:ok[a-z]+|upi|ybl|ibl|axl|paytm|icici|hdfcbank|sbi)\b/gi,
  },
  { tag: 'PAN', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g },
  { tag: 'AADHAAR', regex: /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g },
  { tag: 'PHONE', regex: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g },
];

/** Replaces PII tokens with deterministic placeholders like `[PHONE_1]`. */
export function maskPii(text: string): MaskedText {
  const map = new Map<string, string>();
  let masked = text;
  for (const { tag, regex } of PII_PATTERNS) {
    let count = 0;
    masked = masked.replace(regex, (match) => {
      count += 1;
      const token = `[${tag}_${String(count)}]`;
      map.set(token, match);
      return token;
    });
  }
  return { masked, map };
}

/** Restores placeholders in a single string using the local map. */
export function unmaskText(text: string, map: ReadonlyMap<string, string>): string {
  if (map.size === 0) return text;
  let out = text;
  for (const [token, original] of map.entries()) {
    out = out.replaceAll(token, original);
  }
  return out;
}

/** Restores placeholders inside every returned proposal's value and quote. */
export function unmaskProposals(
  proposals: readonly Proposal[],
  map: ReadonlyMap<string, string>,
): Proposal[] {
  if (map.size === 0) return [...proposals];
  return proposals.map((p) => ({
    ...p,
    value: unmaskText(p.value, map),
    quote: unmaskText(p.quote, map),
  }));
}
