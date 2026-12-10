/**
 * @module components/CopyText
 * An editable text box with Copy (and optional Download) buttons. Edits stay
 * until the source changes (the parent remounts it with a new `key`).
 */
import { useId, useState, type ReactElement } from 'react';
import { downloadText } from '../lib/download';

/** Props for {@link CopyText}. */
export interface CopyTextProps {
  readonly label: string;
  readonly initial: string;
  readonly copyLabel: string;
  /** When set, a Download button saves the edited text under this name. */
  readonly fileName?: string;
}

type CopyStatus = '' | 'Copied to clipboard.' | 'Copy failed: select the text and press Ctrl+C.';

/** Props for {@link CopyActions}. */
interface CopyActionsProps {
  readonly text: string;
  readonly copyLabel: string;
  readonly fileName: string | undefined;
  readonly status: CopyStatus;
  readonly onStatus: (status: CopyStatus) => void;
}

/** Copy and Download buttons plus the live copy status. */
function CopyActions({
  text,
  copyLabel,
  fileName,
  status,
  onStatus,
}: CopyActionsProps): ReactElement {
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(text);
      onStatus('Copied to clipboard.');
    } catch {
      onStatus('Copy failed: select the text and press Ctrl+C.');
    }
  };
  return (
    <div className="row">
      <button type="button" onClick={() => void copy()}>
        {copyLabel}
      </button>
      {fileName ? (
        <button
          type="button"
          className="secondary"
          onClick={() => {
            downloadText(fileName, text);
          }}
        >
          Download .txt
        </button>
      ) : null}
      <span role="status">{status}</span>
    </div>
  );
}

/**
 * Renders the editable text and its actions.
 * @param props See {@link CopyTextProps}.
 * @returns The labelled text box.
 */
export function CopyText({ label, initial, copyLabel, fileName }: CopyTextProps): ReactElement {
  const [text, setText] = useState(initial);
  const [status, setStatus] = useState<CopyStatus>('');
  const id = useId();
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
      <CopyActions
        text={text}
        copyLabel={copyLabel}
        fileName={fileName}
        status={status}
        onStatus={setStatus}
      />
    </div>
  );
}
