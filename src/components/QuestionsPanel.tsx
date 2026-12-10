/**
 * @module components/QuestionsPanel
 * Risk-ranked client questions: tick which to send, edit, copy.
 */
import { useState, type ReactElement } from 'react';
import { DECISIONS } from '../core/checklist';
import { formatQuestions } from '../core/questions';
import type { ClientQuestion } from '../core/types';
import { CopyText } from './CopyText';

/** Props for {@link QuestionsPanel}. */
export interface QuestionsPanelProps {
  readonly questions: readonly ClientQuestion[];
}

/**
 * Renders the question checklist and the copyable message.
 * @param props See {@link QuestionsPanelProps}.
 * @returns The panel content.
 */
export function QuestionsPanel({ questions }: QuestionsPanelProps): ReactElement {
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
      <CopyText
        key={message}
        label="Message to the client"
        initial={message}
        copyLabel="Copy questions"
      />
    </>
  );
}
