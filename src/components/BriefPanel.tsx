/**
 * @module components/BriefPanel
 * The draft brief: deliverables checklist at a glance, extra Markdown and
 * WhatsApp exports, and the full editable, copyable brief text.
 */
import { useState, type ReactElement } from 'react';
import { formatBrief, type Brief } from '../core/brief';
import { formatBriefMarkdown, formatWhatsApp } from '../core/export';
import type { ClientQuestion } from '../core/types';
import { downloadText } from '../lib/download';
import { CopyText } from './CopyText';

/** Props for {@link BriefPanel}. */
export interface BriefPanelProps {
  readonly brief: Brief;
  readonly questions?: readonly ClientQuestion[];
}

function ExtraExports({
  brief,
  questions,
}: {
  readonly brief: Brief;
  readonly questions: readonly ClientQuestion[];
}): ReactElement {
  const [status, setStatus] = useState('');
  const copy = (text: string, label: string): void => {
    void navigator.clipboard.writeText(text);
    setStatus(label);
  };
  const onCopyMd = () => {
    copy(formatBriefMarkdown(brief), 'Copied Markdown!');
  };
  const onDownloadMd = () => {
    downloadText('project-brief.md', formatBriefMarkdown(brief));
  };
  const onCopyWa = () => {
    copy(formatWhatsApp(brief, questions), 'Copied for WhatsApp!');
  };
  return (
    <div className="row export-bar">
      <button type="button" className="secondary" onClick={onCopyMd}>
        Copy Markdown
      </button>
      <button type="button" className="secondary" onClick={onDownloadMd}>
        Download .md
      </button>
      <button type="button" className="secondary" onClick={onCopyWa}>
        Copy for WhatsApp
      </button>
      {status ? (
        <span className="hint" role="status">
          {status}
        </span>
      ) : null}
    </div>
  );
}

/**
 * Renders the brief summary, extra exports, and copy box.
 * @param props See {@link BriefPanelProps}.
 * @returns The panel content.
 */
export function BriefPanel({ brief, questions }: BriefPanelProps): ReactElement {
  const text = formatBrief(brief);
  return (
    <>
      <h3>Deliverables checklist</h3>
      {brief.deliverables.length > 0 ? (
        <ul className="checklist">
          {brief.deliverables.map((d) => (
            <li key={d}>☐ {d}</li>
          ))}
        </ul>
      ) : (
        <p>No deliverable is confirmed yet. Ask the client first.</p>
      )}
      <p className="hint">
        {brief.open.length} decision(s) still “To be confirmed”. The brief only states what the
        client actually wrote.
      </p>
      <ExtraExports brief={brief} questions={questions ?? []} />
      <CopyText
        key={text}
        label="Draft brief"
        initial={text}
        copyLabel="Copy brief"
        fileName="project-brief.txt"
      />
    </>
  );
}
