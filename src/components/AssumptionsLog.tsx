/**
 * @module components/AssumptionsLog
 * "AI assumptions caught": an audit line, every proposal the checks dropped
 * or changed, plus a live "See the checker catch a fake quote" demo button.
 */
import { useState, type ReactElement } from 'react';
import { DECISIONS } from '../core/checklist';
import type { CaughtAssumption, Proposal, Span } from '../core/types';
import { verifyProposals } from '../core/verify';

/** Props for {@link AssumptionsLog}. */
export interface AssumptionsLogProps {
  readonly caught: readonly CaughtAssumption[];
  /** Audit line from {@link auditSummary}. */
  readonly audit: string;
  readonly onShow: (span: Span) => void;
  /** Original request text, used by the live fake-quote demo button. */
  readonly request?: string;
}

const FAKE_PROPOSAL: Proposal = {
  decision: 'pages',
  label: 'confirmed',
  value: '12 pages with custom CMS',
  quote: '12-page custom CMS portal',
};

function FakeQuoteDemo({ request }: { readonly request: string }): ReactElement {
  const [demoCaught, setDemoCaught] = useState<CaughtAssumption | null>(null);
  return (
    <div className="fake-demo">
      <button
        type="button"
        className="link"
        onClick={() => {
          setDemoCaught(verifyProposals(request, [FAKE_PROPOSAL]).caught[0] ?? null);
        }}
      >
        See the checker catch a fake quote
      </button>
      {demoCaught ? (
        <p className="reason" role="status">
          <strong>Dropped</strong> {DECISIONS[demoCaught.decision].title}: “{demoCaught.value}” —{' '}
          {demoCaught.reason}.
        </p>
      ) : null}
    </div>
  );
}

/**
 * Renders the caught-assumptions list and live fake-quote verifier demo.
 * @param props See {@link AssumptionsLogProps}.
 * @returns The log section.
 */
export function AssumptionsLog({
  caught,
  audit,
  onShow,
  request = '',
}: AssumptionsLogProps): ReactElement {
  return (
    <section aria-labelledby="caught-heading" className="card caught">
      <h2 id="caught-heading">AI assumptions caught ({caught.length})</h2>
      <p className="audit">{audit}</p>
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
      <FakeQuoteDemo request={request} />
    </section>
  );
}
