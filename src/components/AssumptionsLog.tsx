/**
 * @module components/AssumptionsLog
 * "AI assumptions caught": every proposal the checks dropped or downgraded.
 */
import type { ReactElement } from 'react';
import { DECISIONS } from '../core/checklist';
import type { CaughtAssumption, Span } from '../core/types';

/** Props for {@link AssumptionsLog}. */
export interface AssumptionsLogProps {
  readonly caught: readonly CaughtAssumption[];
  readonly onShow: (span: Span) => void;
}

/**
 * Renders the caught-assumptions list.
 * @param props See {@link AssumptionsLogProps}.
 * @returns The log section.
 */
export function AssumptionsLog({ caught, onShow }: AssumptionsLogProps): ReactElement {
  return (
    <section aria-labelledby="caught-heading" className="card caught">
      <h2 id="caught-heading">AI assumptions caught ({caught.length})</h2>
      {caught.length === 0 ? (
        <p className="hint">Nothing caught: every AI item was backed by the client’s words.</p>
      ) : null}
      <ul>
        {caught.map((c, i) => (
          <li key={`${c.decision}-${String(i)}`}>
            <strong>{c.kind === 'dropped' ? 'Dropped' : 'Changed'}</strong>{' '}
            {DECISIONS[c.decision].title}: “{c.value}” — {c.reason}.
            {c.span ? (
              <button
                type="button"
                className="link"
                onClick={() => {
                  if (c.span) onShow(c.span);
                }}
              >
                Show in request
              </button>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
