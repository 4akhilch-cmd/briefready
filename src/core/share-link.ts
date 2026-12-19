/**
 * @module core/share-link
 * Stateless client-answer link: encodes open questions and option choices into
 * a URL `#q=` fragment (never sent to a server), decodes safely (rejecting
 * corrupt or oversized payloads), and formats the client's answers for WhatsApp
 * or pasting back into BriefReady's ReplyBox.
 */
import { z } from 'zod';
import type { ClientQuestion } from './types';

/** One question embedded in a shareable client link. */
export interface SharedQuestion {
  readonly t: string;
  readonly o?: readonly string[];
}

/** Decoded payload from a `#q=` client answer link. */
export interface ClientLinkPayload {
  readonly p: string;
  readonly q: readonly SharedQuestion[];
}

const MAX_FRAGMENT_CHARS = 6000;

const SharedQuestionSchema = z.object({
  t: z.string().min(1).max(400),
  o: z.array(z.string().min(1).max(120)).max(6).optional(),
});

const PayloadSchema = z.object({
  p: z.string().min(1).max(120),
  q: z.array(SharedQuestionSchema).min(1).max(12),
});

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

function fromBase64Url(encoded: string): string {
  const padded = encoded.replaceAll('-', '+').replaceAll('_', '/');
  const mod = padded.length % 4;
  const base64 = mod === 0 ? padded : `${padded}${'='.repeat(4 - mod)}`;
  const binary = atob(base64);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** Encodes ticked questions + chosen options into a full `#q=` URL. */
export function encodeClientLink(
  baseUrl: string,
  title: string,
  questions: readonly ClientQuestion[],
  selectedOptions?: Readonly<Record<string, readonly string[]>>,
): string {
  const ticked = questions.filter((q) => q.ticked).slice(0, 12);
  const payload: ClientLinkPayload = {
    p: title.slice(0, 120) || 'Project brief',
    q: ticked.map((q) => {
      const opts = q.itemId ? selectedOptions?.[q.itemId] : undefined;
      return opts && opts.length > 0 ? { t: q.text, o: opts.slice(0, 6) } : { t: q.text };
    }),
  };
  const encoded = toBase64Url(JSON.stringify(payload));
  const cleanBase = baseUrl.split('#')[0] ?? baseUrl;
  return `${cleanBase}#q=${encoded}`;
}

/** Decodes a `#q=` hash fragment; returns null if missing, corrupt, or oversized. */
export function decodeClientLink(hash: string): ClientLinkPayload | null {
  if (!hash.startsWith('#q=')) return null;
  const encoded = hash.slice(3);
  if (encoded.length === 0 || encoded.length > MAX_FRAGMENT_CHARS) return null;
  try {
    const json = fromBase64Url(encoded);
    const parsed = PayloadSchema.safeParse(JSON.parse(json));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** Formats the client's answers as a structured reply ready to paste or send on WhatsApp. */
export function formatClientAnswers(
  payload: ClientLinkPayload,
  answers: Readonly<Record<number, string>>,
): string {
  const lines = payload.q
    .map((_, idx) => {
      const ans = answers[idx]?.trim();
      return ans ? `${String(idx + 1)}. ${ans}` : '';
    })
    .filter(Boolean);
  if (lines.length === 0) return '';
  return [`Answers for ${payload.p}:`, ...lines].join('\n');
}

/** Builds a safe `https://wa.me/?text=` URL for sending answers on WhatsApp. */
export function buildWhatsAppUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
