/**
 * @module components/labels
 * Display text for labels (shown as words, never colour alone).
 */
import type { Label } from '../core/types';

/** Human label names, in the order groups are shown. */
export const LABEL_TEXT: Readonly<Record<Label, string>> = {
  confirmed: 'Confirmed',
  excluded: 'Not wanted',
  unclear: 'Unclear',
  missing: 'Missing',
};

/** Group order on the Review tab. */
export const LABEL_ORDER: readonly Label[] = ['confirmed', 'excluded', 'unclear', 'missing'];
