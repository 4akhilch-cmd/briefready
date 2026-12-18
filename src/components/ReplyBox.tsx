/**
 * @module components/ReplyBox
 * Improvement 2 UI: "Client replied? Paste the reply" box, version badge,
 * "What changed" summary, "Not matched" drawer, and one-click Undo last reply.
 */
import { useId, useState, type ReactElement, type SubmitEvent } from 'react';
import type { ClientReply } from '../core/types';
import { ErrorText } from './RequestForm';

/** Props for {@link ReplyBox}. */
export interface ReplyBoxProps {
  readonly version: number;
  readonly replies: readonly ClientReply[];
  readonly busy: boolean;
  readonly canUndoReply: boolean;
  readonly onApplyReply: (text: string) => void;
  readonly onUndoReply: () => void;
}

function UnmatchedDrawer({
  unmatched,
}: {
  readonly unmatched: readonly string[];
}): ReactElement | null {
  if (unmatched.length === 0) return null;
  return (
    <details className="unmatched-drawer">
      <summary>Not matched (never applied automatically) ({unmatched.length})</summary>
      <ul>
        {unmatched.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </details>
  );
}

function ReplyHistory({
  latest,
  canUndoReply,
  onUndoReply,
}: {
  readonly latest: ClientReply;
  readonly canUndoReply: boolean;
  readonly onUndoReply: () => void;
}): ReactElement {
  return (
    <div className="reply-history">
      <div className="row">
        <strong>What changed (v{latest.version})</strong>
        {canUndoReply ? (
          <button type="button" className="link" onClick={onUndoReply}>
            Undo last reply
          </button>
        ) : null}
      </div>
      {latest.changes.length > 0 ? (
        <ul className="reply-changes">
          {latest.changes.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      ) : (
        <p className="hint">No decisions changed from this reply.</p>
      )}
      <UnmatchedDrawer unmatched={latest.unmatched} />
    </div>
  );
}

const REPLY_PLACEHOLDER =
  'Paste what the client replied (e.g. 5 pages is fine, launch on 20 January)…';

interface ReplyFormProps {
  readonly busy: boolean;
  readonly onApplyReply: (text: string) => void;
}

function ReplyForm({ busy, onApplyReply }: ReplyFormProps): ReactElement {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const id = useId();
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const trimmed = text.trim();
    if (trimmed.length < 3) {
      setError('Paste the client’s reply first.');
    } else {
      onApplyReply(trimmed);
      setText('');
      setError('');
    }
  };
  return (
    <form onSubmit={submit}>
      <label htmlFor={id} className="sr-only">
        Client reply message
      </label>
      <textarea
        id={id}
        rows={3}
        value={text}
        placeholder={REPLY_PLACEHOLDER}
        onChange={(e) => {
          setText(e.target.value);
          setError('');
        }}
      />
      <ErrorText message={error} />
      <button type="submit" className="secondary" disabled={busy}>
        {busy ? 'Applying reply…' : 'Apply reply'}
      </button>
    </form>
  );
}

/** Renders the client-reply form and latest reply diff. */
export function ReplyBox({
  version,
  replies,
  busy,
  canUndoReply,
  onApplyReply,
  onUndoReply,
}: ReplyBoxProps): ReactElement {
  const latest = replies.at(-1);
  return (
    <section className="card reply-box" aria-label="Client reply">
      <div className="row reply-head">
        <h2>Client replied? Paste the reply</h2>
        <span className="tag">v{version}</span>
      </div>
      <ReplyForm busy={busy} onApplyReply={onApplyReply} />
      {latest ? (
        <ReplyHistory latest={latest} canUndoReply={canUndoReply} onUndoReply={onUndoReply} />
      ) : null}
    </section>
  );
}
