/**
 * @module core/hints
 * Live client-side hints while typing (no API call): vague word count,
 * whether budget is found, and how many checklist decisions are mentioned.
 */
import { checklistFor, detectProjectType } from './checklist';
import { rulesProposals } from './rules';
import { findVagueTerms } from './vague';

/** Computes a one-line live hint for a draft request, or empty string if too short. */
export function liveHints(text: string): string {
  const trimmed = text.trim();
  if (trimmed.length < 10) return '';
  const vagueCount = findVagueTerms(trimmed).length;
  const proposals = rulesProposals(trimmed);
  const checklist = checklistFor(detectProjectType(trimmed));
  const mentioned = new Set(proposals.map((p) => p.decision).filter((d) => checklist.includes(d)));
  const hasBudget = mentioned.has('budget');
  const vaguePart = `${String(vagueCount)} vague ${vagueCount === 1 ? 'word' : 'words'}`;
  const budgetPart = hasBudget ? 'budget found' : 'no budget yet';
  const decPart = `${String(mentioned.size)} of ${String(checklist.length)} decisions mentioned`;
  return `${vaguePart} · ${budgetPart} · ${decPart}`;
}
