/**
 * @module core/chat
 * Detects WhatsApp and Telegram chat exports, strips timestamps and sender
 * prefixes for analysis, excludes the freelancer's own lines ("Me:", "You:"),
 * and maps every analysed character back to its original offset in the request.
 */
import type { IgnoredLine, Span } from './types';

/** Parsed view of a request: client-only text plus offset map to the original. */
export interface ParsedChat {
  readonly isChat: boolean;
  readonly clientText: string;
  readonly offsetMap: readonly number[];
  readonly ignoredLines: readonly IgnoredLine[];
}

const BRACKET_CHAT =
  /^\[?\d{1,2}[/-]\d{1,2}[/-]\d{2,4},?\s+[\d:]+(?:\s?[APap][Mm])?\]\s+([^:]{1,40}):\s*/;

const DASH_CHAT =
  /^\d{1,2}[/-]\d{1,2}[/-]\d{2,4},?\s+[\d:]+(?:\s?[APap][Mm])?\s*-\s*([^:]{1,40}):\s*/;

const SELF_SENDERS = new Set(['me', 'you', 'myself', 'freelancer', 'developer', 'designer']);

interface LineMatch {
  readonly sender: string;
  readonly prefixLen: number;
}

function matchChatLine(line: string): LineMatch | null {
  const m = BRACKET_CHAT.exec(line) ?? DASH_CHAT.exec(line);
  if (!m?.[1]) return null;
  return { sender: m[1].trim(), prefixLen: m[0].length };
}

function isSelfSender(sender: string): boolean {
  return SELF_SENDERS.has(sender.toLowerCase());
}

function identityMap(length: number): number[] {
  return Array.from({ length }, (_, i) => i);
}

function appendMapped(out: { text: string; map: number[] }, body: string, bodyStart: number): void {
  if (out.text.length > 0) {
    out.text += '\n';
    out.map.push(Math.max(0, bodyStart - 1));
  }
  for (let i = 0; i < body.length; i += 1) {
    out.text += body.charAt(i);
    out.map.push(bodyStart + i);
  }
}

/** Parses a request; strips chat prefixes/self-lines and quoted email lines (> ...). */
export function parseChat(request: string): ParsedChat {
  const lines = request.split('\n');
  const hasChat = lines.some((l) => matchChatLine(l) !== null);
  const hasQuotedEmail = lines.some((l) => /^\s*>/.test(l));
  if (!hasChat && !hasQuotedEmail) {
    return {
      isChat: false,
      clientText: request,
      offsetMap: identityMap(request.length),
      ignoredLines: [],
    };
  }
  return extractChatLines(lines, hasChat);
}

function extractChatLines(lines: readonly string[], isChat: boolean): ParsedChat {
  const out = { text: '', map: [] as number[] };
  const ignoredLines: IgnoredLine[] = [];
  let cursor = 0;
  let ignoringContinuation = false;

  for (const line of lines) {
    const match = matchChatLine(line);
    if (match) {
      const bodyStart = cursor + match.prefixLen;
      const body = line.slice(match.prefixLen);
      ignoringContinuation = isSelfSender(match.sender);
      if (ignoringContinuation) {
        ignoredLines.push({
          sender: match.sender,
          text: body.trim(),
          span: { start: cursor, end: cursor + line.length },
        });
      } else if (body.length > 0) {
        appendMapped(out, body, bodyStart);
      }
    } else if (!ignoringContinuation && line.length > 0 && !/^\s*>/.test(line)) {
      appendMapped(out, line, cursor);
    }
    cursor += line.length + 1;
  }
  return { isChat, clientText: out.text, offsetMap: out.map, ignoredLines };
}

/** Maps a span in `clientText` back to exact offsets in the original request. */
export function mapSpan(span: Span, offsetMap: readonly number[]): Span {
  if (offsetMap.length === 0) return span;
  const start = offsetMap[span.start] ?? span.start;
  const end = (offsetMap[Math.max(span.start, span.end - 1)] ?? start) + 1;
  return { start, end };
}
