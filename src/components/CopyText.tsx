/**
 * @module components/CopyText
 * An editable text box with a Copy button. Edits stay until the source
 * changes (the parent remounts it with a new `key`).
 */
import { useId, useState, type ReactElement } from 'react';

/** Props for {@link CopyText}. */
export interface CopyTextProps {
  readonly label: string;
  readonly initial: string;
  readonly copyLabel: string;
}

type CopyStatus = '' | 'Copied to clipboard.' | 'Copy failed: select the text and press Ctrl+C.';

/**
 * Renders the editable text and copy button with a live status.
 * @param props See {@link CopyTextProps}.
 * @returns The labelled text box.
 */
export function CopyText({ label, initial, copyLabel }: CopyTextProps): ReactElement {
  const [text, setText] = useState(initial);
  const [status, setStatus] = useState<CopyStatus>('');
  const id = useId();
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(text);
      setStatus('Copied to clipboard.');
    } catch {
      setStatus('Copy failed: select the text and press Ctrl+C.');
    }
  };
  return (
    <div className="copy-text">
      <label htmlFor={id}>{label} (you can edit this before copying)</label>
      <textarea
        id={id}
        rows={Math.min(24, text.split('\n').length + 2)}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setStatus('');
        }}
      />
      <div className="row">
        <button
          type="button"
          onClick={() => {
            void copy();
          }}
        >
          {copyLabel}
        </button>
        <span role="status">{status}</span>
      </div>
    </div>
  );
}
