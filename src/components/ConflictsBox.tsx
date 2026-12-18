/**
 * @module components/ConflictsBox
 * "Doesn't add up" box at the top of the review, showing in-request or
 * client-reply contradictions with both quotes clickable to highlight.
 */
import type { ReactElement } from 'react';
import type { Conflict, Span } from '../core/types';

/** Props for {@link ConflictsBox}. */
export interface ConflictsBoxProps {
  readonly conflicts: readonly Conflict[];
  readonly onShow: (span: Span) => void;
  readonly onResolve?: (conflictId: string, choice: 'original' | 'reply') => void;
}

function ConflictQuotes({
  conflict,
  onShow,
}: {
  readonly conflict: Conflict;
  readonly onShow: (span: Span) => void;
}): ReactElement {
  return (
    <div className="row conflict-quotes">
      {conflict.quotes.map((quote, idx) => {
        const span = conflict.spans?.[idx];
        const key = `${conflict.id}-${String(idx)}`;
        if (!span) {
          return (
            <span key={key} className="quote">
              “{quote}”
            </span>
          );
        }
        return (
          <button
            key={key}
            type="button"
            className="link quote-btn"
            onClick={() => {
              onShow(span);
            }}
          >
            “{quote}”
          </button>
        );
      })}
    </div>
  );
}

function ResolveButtons({
  conflictId,
  onResolve,
}: {
  readonly conflictId: string;
  readonly onResolve: (id: string, choice: 'original' | 'reply') => void;
}): ReactElement {
  return (
    <div className="row actions">
      <button
        type="button"
        className="secondary"
        onClick={() => {
          onResolve(conflictId, 'original');
        }}
      >
        Keep original
      </button>
      <button
        type="button"
        className="secondary"
        onClick={() => {
          onResolve(conflictId, 'reply');
        }}
      >
        Use reply
      </button>
    </div>
  );
}

function ConflictRow({
  conflict,
  onShow,
  onResolve,
}: {
  readonly conflict: Conflict;
  readonly onShow: (span: Span) => void;
  readonly onResolve?: (conflictId: string, choice: 'original' | 'reply') => void;
}): ReactElement {
  return (
    <li className="conflict-item">
      <p className="conflict-msg">{conflict.message}</p>
      <ConflictQuotes conflict={conflict} onShow={onShow} />
      {conflict.kind === 'reply' && !conflict.resolved && onResolve ? (
        <ResolveButtons conflictId={conflict.id} onResolve={onResolve} />
      ) : null}
    </li>
  );
}

/** Renders the "Doesn't add up" box when there are active conflicts. */
export function ConflictsBox({
  conflicts,
  onShow,
  onResolve,
}: ConflictsBoxProps): ReactElement | null {
  const active = conflicts.filter((c) => !c.resolved);
  if (active.length === 0) return null;
  return (
    <section className="card conflicts-box" aria-label="Doesn't add up">
      <h2>Doesn’t add up ({active.length})</h2>
      <ul className="conflict-list">
        {active.map((conflict) => (
          <ConflictRow
            key={conflict.id}
            conflict={conflict}
            onShow={onShow}
            {...(onResolve ? { onResolve } : {})}
          />
        ))}
      </ul>
    </section>
  );
}
