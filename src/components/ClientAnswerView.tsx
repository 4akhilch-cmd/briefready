/**
 * @module components/ClientAnswerView
 * Stateless client-side questionnaire rendered when opened via a `#q=` link.
 * Handles corrupt/oversized fragments gracefully and lets the client copy
 * answers or send them on WhatsApp (zero server storage).
 */
import { useState, type ReactElement } from 'react';
import {
  buildWhatsAppUrl,
  formatClientAnswers,
  type ClientLinkPayload,
  type SharedQuestion,
} from '../core/share-link';

/** Props for {@link ClientAnswerView}. */
export interface ClientAnswerViewProps {
  readonly payload: ClientLinkPayload | null;
  readonly onExit: () => void;
}

interface QuestionFieldProps {
  readonly idx: number;
  readonly question: SharedQuestion;
  readonly value: string;
  readonly onChange: (val: string) => void;
}

function QuestionField({ idx, question, value, onChange }: QuestionFieldProps): ReactElement {
  const inputId = `client-q-${String(idx)}`;
  return (
    <div className="client-q">
      <label htmlFor={inputId}>
        {idx + 1}. {question.t}
      </label>
      {question.o && question.o.length > 0 ? (
        <div
          className="option-chips"
          role="group"
          aria-label={`Choices for question ${String(idx + 1)}`}
        >
          {question.o.map((opt) => (
            <button
              key={opt}
              type="button"
              className={`chip${value === opt ? ' chip-on' : ''}`}
              aria-pressed={value === opt}
              onClick={() => {
                onChange(opt);
              }}
            >
              {opt}
            </button>
          ))}
        </div>
      ) : null}
      <input
        id={inputId}
        type="text"
        value={value}
        placeholder="Type your answer or pick an option above…"
        onChange={(e) => {
          onChange(e.target.value);
        }}
      />
    </div>
  );
}

function AnswerActions({
  formatted,
  copied,
  onCopy,
}: {
  readonly formatted: string;
  readonly copied: boolean;
  readonly onCopy: () => void;
}): ReactElement {
  return (
    <div className="row actions">
      <button type="button" disabled={!formatted} onClick={onCopy}>
        Copy my answers
      </button>
      {formatted ? (
        <a
          className="wa-link"
          href={buildWhatsAppUrl(formatted)}
          target="_blank"
          rel="noopener noreferrer"
        >
          Send on WhatsApp
        </a>
      ) : null}
      {copied ? (
        <span className="hint" role="status">
          Copied! Paste into chat.
        </span>
      ) : null}
    </div>
  );
}

function InvalidLinkView({ onExit }: { readonly onExit: () => void }): ReactElement {
  return (
    <section className="card client-view" aria-label="Invalid client link">
      <h2>This client link is invalid or incomplete</h2>
      <p className="hint">Ask your developer for a fresh link, or open BriefReady below.</p>
      <button type="button" onClick={onExit}>
        Open BriefReady
      </button>
    </section>
  );
}

/** Renders the client-answer form, or a clean recovery screen if the link is invalid. */
export function ClientAnswerView({ payload, onExit }: ClientAnswerViewProps): ReactElement {
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [copied, setCopied] = useState(false);
  if (!payload) return <InvalidLinkView onExit={onExit} />;
  const formatted = formatClientAnswers(payload, answers);
  return (
    <section className="card client-view" aria-label="Client questions">
      <div className="row reply-head">
        <h2>Questions for: {payload.p}</h2>
        <button type="button" className="link" onClick={onExit}>
          Open BriefReady
        </button>
      </div>
      <p className="hint">Pick options or type short answers, then copy or send on WhatsApp.</p>
      {payload.q.map((q, idx) => (
        <QuestionField
          key={q.t}
          idx={idx}
          question={q}
          value={answers[idx] ?? ''}
          onChange={(val) => {
            setAnswers((prev) => ({ ...prev, [idx]: val }));
            setCopied(false);
          }}
        />
      ))}
      <AnswerActions
        formatted={formatted}
        copied={copied}
        onCopy={() => {
          void navigator.clipboard.writeText(formatted);
          setCopied(true);
        }}
      />
    </section>
  );
}
