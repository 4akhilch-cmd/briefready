/**
 * @module components/SettledMeter
 * One box per checklist decision: filled when a Confirmed item settles it.
 */
import type { ReactElement } from 'react';
import { DECISIONS, checklistFor } from '../core/checklist';
import { isSettled } from '../core/review';
import type { ReviewResult } from '../core/types';

/**
 * Renders the checklist as a row of settled / open boxes.
 * @param props The current review.
 * @returns The meter list.
 */
export function SettledMeter({ result }: { readonly result: ReviewResult }): ReactElement {
  return (
    <ol className="meter" aria-label="Checklist decisions">
      {checklistFor(result.projectType).map((d) => {
        const done = isSettled(result.items, d);
        return (
          <li key={d} className={done ? 'on' : 'off'}>
            {DECISIONS[d].title}
            <span className="sr-only">{done ? ': settled' : ': open'}</span>
          </li>
        );
      })}
    </ol>
  );
}
