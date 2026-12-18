/**
 * @module components/RequestForm
 * Where the user pastes a client request or picks a sample.
 */
import { useId, useState, type ReactElement, type SubmitEvent } from 'react';
import { API } from '../config';
import { liveHints } from '../core/hints';
import { SampleButtons } from './SampleButtons';

/** Props for {@link RequestForm}. */
export interface RequestFormProps {
  readonly onSubmit: (text: string) => void;
  readonly busy: boolean;
}

function RequestHint({
  id,
  length,
  hints,
}: {
  readonly id: string;
  readonly length: number;
  readonly hints: string;
}): ReactElement {
  return (
    <>
      {hints ? (
        <p className="live-hints" aria-live="polite">
          {hints}
        </p>
      ) : null}
      <p id={id} className="hint">
        {length} / {API.maxUserInputChars} characters. Privacy: phone numbers, emails, UPI IDs,
        Aadhaar and PAN are masked before sending to Gemini and restored only in this browser. Your
        last review stays in this browser until you clear it.
      </p>
    </>
  );
}

/** Alert text, rendered only when there is a message. */
export function ErrorText({ message }: { readonly message: string }): ReactElement | null {
  return message ? (
    <p role="alert" className="error">
      {message}
    </p>
  ) : null;
}

const TOO_SHORT = `Paste a real request (at least ${String(API.minRequestChars)} characters).`;
const TOO_LONG = `Request is too long (maximum ${API.maxUserInputChars.toLocaleString('en-US')} characters).`;

function validateRequest(text: string): string {
  const len = text.trim().length;
  if (len < API.minRequestChars) return TOO_SHORT;
  if (len > API.maxUserInputChars) return TOO_LONG;
  return '';
}

/**
 * Renders the request textarea, sample buttons and the Review button.
 * @param props See {@link RequestFormProps}.
 * @returns The form.
 */
export function RequestForm({ onSubmit, busy }: RequestFormProps): ReactElement {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const id = useId();
  const handleSubmit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const message = validateRequest(text);
    setError(message);
    if (!message) onSubmit(text.trim());
  };
  const change = (value: string): void => {
    setText(value);
    setError('');
  };
  return (
    <form className="request-form card" onSubmit={handleSubmit}>
      <label htmlFor={id}>Client request</label>
      <textarea
        id={id}
        rows={7}
        value={text}
        aria-describedby={`${id}-hint`}
        placeholder="Paste the client's message here…"
        onChange={(e) => {
          change(e.target.value);
        }}
      />
      <RequestHint id={`${id}-hint`} length={text.length} hints={liveHints(text)} />
      <ErrorText message={error} />
      <SampleButtons onPick={change} />
      <button type="submit" disabled={busy} aria-busy={busy}>
        {busy ? 'Reviewing…' : 'Review request'}
      </button>
    </form>
  );
}
