/**
 * @module components/OriginalRequest
 * The client's words, unchanged, with every quoted phrase marked in its
 * label's style and the selected quote highlighted.
 */
import type { ReactElement } from 'react';
import { annotate, type Segment } from '../core/annotate';
import type { ReviewItem, Span } from '../core/types';
import { LABEL_TEXT } from './labels';

/** Props for {@link OriginalRequest}. */
export interface OriginalRequestProps {
  readonly request: string;
  readonly items: readonly ReviewItem[];
  readonly highlight: Span | null;
}

function SegmentView({ segment }: { readonly segment: Segment }): ReactElement {
  if (segment.active) return <mark>{segment.text}</mark>;
  if (!segment.label) return <>{segment.text}</>;
  return (
    <span className={`ann ann-${segment.label}`} title={LABEL_TEXT[segment.label]}>
      {segment.text}
    </span>
  );
}

/**
 * Renders the original request with its annotations.
 * @param props See {@link OriginalRequestProps}.
 * @returns The quoted request.
 */
export function OriginalRequest({ request, items, highlight }: OriginalRequestProps): ReactElement {
  return (
    <section aria-labelledby="original-heading" className="card letter">
      <p className="kicker">From the client · unchanged</p>
      <h2 id="original-heading">Original request</h2>
      <blockquote className="original" aria-live="polite">
        {annotate(request, items, highlight).map((s, i) => (
          <SegmentView key={`${String(i)}-${s.text}`} segment={s} />
        ))}
      </blockquote>
      <p className="ann-key" aria-hidden="true">
        <span className="ann ann-confirmed">confirmed</span>
        <span className="ann ann-unclear">unclear</span>
        <span className="ann ann-excluded">not wanted</span>
        <span className="key-mark">selected</span>
      </p>
    </section>
  );
}
