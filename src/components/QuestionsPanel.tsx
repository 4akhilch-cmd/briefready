/**
 * @module components/QuestionsPanel
 * Risk-ranked client questions: tick which to send, edit, copy, or copy a
 * stateless client answer link (`#q=...`).
 */
import { useState, type ReactElement } from 'react';
import { DECISIONS } from '../core/checklist';
import { formatQuestions } from '../core/questions';
import { encodeClientLink } from '../core/share-link';
import type { ClientQuestion } from '../core/types';
import { CopyText } from './CopyText';

/** Props for {@link QuestionsPanel}. */
export interface QuestionsPanelProps {
  readonly questions: readonly ClientQuestion[];
  readonly projectTitle?: string;
  readonly selectedOptions?: Readonly<Record<string, readonly string[]>>;
}

function ShareLinkButton({
  title,
  chosen,
  selectedOptions,
}: {
  readonly title: string;
  readonly chosen: readonly ClientQuestion[];
  readonly selectedOptions?: Readonly<Record<string, readonly string[]>>;
}): ReactElement {
  const [copied, setCopied] = useState(false);
  const copyLink = (): void => {
    const base = `${globalThis.location.origin}${globalThis.location.pathname}`;
    const url = encodeClientLink(base, title, chosen, selectedOptions);
    void navigator.clipboard.writeText(url);
    setCopied(true);
  };
  return (
    <div className="row share-bar">
      <button
        type="button"
        className="secondary"
        disabled={!chosen.some((q) => q.ticked)}
        onClick={copyLink}
      >
        Copy client answer link
      </button>
      {copied ? (
        <span className="hint" role="status">
          Client link copied! Send it on WhatsApp or email.
        </span>
      ) : null}
    </div>
  );
}

/**
 * Renders the question checklist, shareable client link button, and copyable message.
 * @param props See {@link QuestionsPanelProps}.
 * @returns The panel content.
 */
export function QuestionsPanel({
  questions,
  projectTitle = 'Project brief',
  selectedOptions,
}: QuestionsPanelProps): ReactElement {
  const [ticked, setTicked] = useState(() => questions.map((q) => q.ticked));
  if (questions.length === 0) return <p>No open questions: every checklist decision is settled.</p>;
  const chosen = questions.map((q, i) => ({ ...q, ticked: ticked[i] ?? false }));
  const message = formatQuestions(chosen);
  return (
    <>
      <fieldset>
        <legend>
          Questions ranked by rework risk (top {questions.filter((q) => q.ticked).length} ticked)
        </legend>
        {chosen.map((q, i) => (
          <label key={`${q.decision}-${String(i)}`} className="check">
            <input
              type="checkbox"
              checked={q.ticked}
              onChange={() => {
                setTicked(chosen.map((c, j) => (j === i ? !c.ticked : c.ticked)));
              }}
            />
            <span>
              <span className="tag">{DECISIONS[q.decision].title}</span> {q.text}
            </span>
          </label>
        ))}
      </fieldset>
      <ShareLinkButton title={projectTitle} chosen={chosen} selectedOptions={selectedOptions} />
      <CopyText
        key={message}
        label="Message to the client"
        initial={message}
        copyLabel="Copy questions"
      />
    </>
  );
}
