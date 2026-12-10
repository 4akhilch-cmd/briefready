/**
 * @module components/BriefPanel
 * The draft brief: deliverables checklist at a glance, then the full
 * editable, copyable brief text.
 */
import type { ReactElement } from 'react';
import { formatBrief, type Brief } from '../core/brief';
import { CopyText } from './CopyText';

/**
 * Renders the brief summary and copy box.
 * @param props The brief built from the current review.
 * @returns The panel content.
 */
export function BriefPanel({ brief }: { readonly brief: Brief }): ReactElement {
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
