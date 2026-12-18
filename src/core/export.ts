/**
 * @module core/export
 * Extra export formats (Phase 3): Markdown (.md) and compact WhatsApp text.
 */
import { itemLine, type Brief } from './brief';
import type { ClientQuestion } from './types';

function mdSection(heading: string, lines: readonly string[]): string[] {
  return lines.length > 0 ? ['', `## ${heading}`, ...lines] : [];
}

/** Formats the brief as clean GitHub-flavoured Markdown. */
export function formatBriefMarkdown(brief: Brief): string {
  const notIncluded = [
    ...brief.excluded.map((i) => `- ${itemLine(i)}`),
    ...brief.excludedOptions.map((o) => `- ${o} [User-noted: not included]`),
  ];
  return [
    '# Draft Project Brief (BriefReady)',
    '',
    `**Status:** ${brief.settled}`,
    ...mdSection(
      'Confirmed (client’s own words)',
      brief.confirmed.map((i) => `- ${itemLine(i)}`),
    ),
    ...mdSection(
      'Deliverables checklist',
      brief.deliverables.map((d) => `- [ ] ${d}`),
    ),
    ...mdSection('Not included', notIncluded),
    ...mdSection(
      'Maybe later (not in this price)',
      brief.maybeLater.map((i) => `- ${itemLine(i)}`),
    ),
    ...mdSection(
      'To be confirmed',
      brief.open.map((o) => `- **${o.title}:** ${o.detail}`),
    ),
  ].join('\n');
}

/** Compact WhatsApp-ready summary: Confirmed, Not included, and numbered questions. */
export function formatWhatsApp(brief: Brief, questions: readonly ClientQuestion[]): string {
  const parts: string[] = [`*Project Brief* (${brief.settled})`];
  if (brief.confirmed.length > 0) {
    parts.push('', '*Confirmed:*', ...brief.confirmed.map((i) => `• ${itemLine(i)}`));
  }
  const notIncluded = [
    ...brief.excluded.map((i) => `• ${i.value}`),
    ...brief.excludedOptions.map((o) => `• ${o}`),
  ];
  if (notIncluded.length > 0) {
    parts.push('', '*Not included:*', ...notIncluded);
  }
  const ticked = questions.filter((q) => q.ticked);
  if (ticked.length > 0) {
    parts.push(
      '',
      '*Quick questions before I start:*',
      ...ticked.map((q, idx) => `${String(idx + 1)}. ${q.text}`),
    );
  }
  return parts.join('\n');
}
