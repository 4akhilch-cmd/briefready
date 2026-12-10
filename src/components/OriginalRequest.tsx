/**
 * @module components/OriginalRequest
 * The client's words, unchanged, with the selected quote highlighted.
 */
import type { ReactElement } from 'react';
import type { Span } from '../core/types';

/** Props for {@link OriginalRequest}. */
export interface OriginalRequestProps {
  readonly request: string;
  readonly highlight: Span | null;
}

/**
 * Renders the original request, marking the highlighted span.
 * @param props See {@link OriginalRequestProps}.
 * @returns The quoted request.
 */
export function OriginalRequest({ request, highlight }: OriginalRequestProps): ReactElement {
  const body = highlight ? (
    <>
      {request.slice(0, highlight.start)}
      <mark>{request.slice(highlight.start, highlight.end)}</mark>
      {request.slice(highlight.end)}
    </>
  ) : (
    request
  );
  return (
    <section aria-labelledby="original-heading" className="card letter">
      <p className="kicker">From the client · unchanged</p>
      <h2 id="original-heading">Original request</h2>
      <blockquote className="original" aria-live="polite">
        {body}
      </blockquote>
      <p className="hint">
        Click “Show in request” on any item to highlight the client’s exact words.
      </p>
    </section>
  );
}
