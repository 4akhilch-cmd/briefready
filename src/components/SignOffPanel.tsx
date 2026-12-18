/**
 * @module components/SignOffPanel
 * Improvement 3 UI: printable one-page sign-off summary with traceability badges,
 * live blocker gate, "Copy the blocker questions" fallback, and A4 Print/PDF.
 */
import { useState, type ReactElement } from 'react';
import { buildQuestions, formatQuestions } from '../core/questions';
import { buildSignOff, type SignOffLine, type SignOffSummary } from '../core/signoff';
import type { ReviewResult, Span } from '../core/types';

/** Props for {@link SignOffPanel}. */
export interface SignOffPanelProps {
  readonly result: ReviewResult;
  readonly onShow: (span: Span) => void;
}

function TracedRow({
  line,
  onShow,
}: {
  readonly line: SignOffLine;
  readonly onShow: (span: Span) => void;
}): ReactElement {
  const { span } = line;
  return (
    <li>
      <span className="source-tag">{line.badge}</span> <strong>{line.decisionTitle}:</strong>{' '}
      {line.value}{' '}
      {span ? (
        <button
          type="button"
          className="link quote-btn"
          onClick={() => {
            onShow(span);
          }}
        >
          “{line.evidence}”
        </button>
      ) : (
        <span className="hint">({line.evidence})</span>
      )}
    </li>
  );
}

function TracedList({
  heading,
  lines,
  onShow,
}: {
  readonly heading: string;
  readonly lines: readonly SignOffLine[];
  readonly onShow: (span: Span) => void;
}): ReactElement | null {
  if (lines.length === 0) return null;
  return (
    <section className="signoff-section">
      <h4>{heading}</h4>
      <ul className="signoff-list">
        {lines.map((line) => (
          <TracedRow key={line.id} line={line} onShow={onShow} />
        ))}
      </ul>
    </section>
  );
}

function ReadyBanner(): ReactElement {
  return (
    <div className="signoff-gate gate-ready no-print">
      <p>
        <strong>Ready for sign-off</strong> · 0 blockers left
      </p>
      <button
        type="button"
        onClick={() => {
          globalThis.print();
        }}
      >
        Print / Save as PDF
      </button>
    </div>
  );
}

interface GateBannerProps {
  readonly summary: SignOffSummary;
  readonly blockerText: string;
}

function GateBanner({ summary, blockerText }: GateBannerProps): ReactElement {
  const [copied, setCopied] = useState(false);
  if (summary.ready) return <ReadyBanner />;
  const copyBlockers = (): void => {
    void navigator.clipboard.writeText(blockerText);
    setCopied(true);
  };
  return (
    <div className="signoff-gate gate-blocked no-print" role="status">
      <p>
        <strong>
          Not ready for sign-off: {summary.open.length} open, {summary.activeConflicts.length}{' '}
          conflict
        </strong>{' '}
        ({summary.blockerCount} blockers left)
      </p>
      <ul className="blocker-list">
        {summary.activeConflicts.map((c) => (
          <li key={c.id}>Conflict: {c.message}</li>
        ))}
        {summary.open.map((o) => (
          <li key={o.title}>
            Open: {o.title} — {o.detail}
          </li>
        ))}
      </ul>
      <div className="row">
        <button type="button" className="secondary" onClick={copyBlockers}>
          Copy the blocker questions
        </button>
        {copied ? <span className="hint">Copied blocker questions!</span> : null}
      </div>
    </div>
  );
}

function OpenSection({ open }: { readonly open: SignOffSummary['open'] }): ReactElement | null {
  if (open.length === 0) return null;
  return (
    <section className="signoff-section">
      <h4>To be confirmed</h4>
      <ul className="signoff-list">
        {open.map((o) => (
          <li key={o.title}>
            <strong>{o.title}:</strong> {o.detail}
          </li>
        ))}
      </ul>
    </section>
  );
}

function SignOffSheet({
  summary,
  onShow,
}: {
  readonly summary: SignOffSummary;
  readonly onShow: (span: Span) => void;
}): ReactElement {
  return (
    <article className="signoff-sheet" aria-label="Sign-off summary">
      <header className="signoff-head">
        <h3>{summary.projectTitle}</h3>
        <p className="hint">
          Version v{summary.version} · {summary.date}
        </p>
      </header>
      <TracedList heading="Confirmed scope" lines={summary.confirmed} onShow={onShow} />
      {summary.deliverables.length > 0 ? (
        <section className="signoff-section">
          <h4>Deliverables checklist</h4>
          <ul className="checklist">
            {summary.deliverables.map((d) => (
              <li key={d}>☐ {d}</li>
            ))}
          </ul>
        </section>
      ) : null}
      <TracedList heading="Not included" lines={summary.notIncluded} onShow={onShow} />
      <TracedList
        heading="Maybe later (not in this price)"
        lines={summary.maybeLater}
        onShow={onShow}
      />
      <OpenSection open={summary.open} />
      <div className="approval-line">
        <p>Client approval: Name _____________________________ Date _______________</p>
      </div>
      <footer className="signoff-footer">{summary.footerText}</footer>
    </article>
  );
}

/** Renders the sign-off gate and printable one-page client approval sheet. */
export function SignOffPanel({ result, onShow }: SignOffPanelProps): ReactElement {
  const summary = buildSignOff(result);
  const blockerText = formatQuestions(
    buildQuestions(result.items, result.conflicts, result.selectedOptions),
  );
  return (
    <div className="signoff-wrap">
      <GateBanner summary={summary} blockerText={blockerText} />
      <SignOffSheet summary={summary} onShow={onShow} />
    </div>
  );
}
