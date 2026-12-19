/**
 * @module components/ReviewScreen
 * The result screen: original request and caught assumptions on the left,
 * Review / Brief / Questions tabs on the right.
 */
import { useState, type ReactElement } from 'react';
import { buildBrief } from '../core/brief';
import type { ItemEdit } from '../core/edit';
import { buildQuestions } from '../core/questions';
import { auditSummary, settledCount } from '../core/review';
import { reviewWarnings } from '../core/warnings';
import type { ReviewResult, Span } from '../core/types';
import { AssumptionsLog } from './AssumptionsLog';
import { BriefPanel } from './BriefPanel';
import { ConflictsBox } from './ConflictsBox';
import { OriginalRequest } from './OriginalRequest';
import { QuestionsPanel } from './QuestionsPanel';
import { ReplyBox } from './ReplyBox';
import { ReviewList } from './ReviewList';
import { SettledMeter } from './SettledMeter';
import { SignOffPanel } from './SignOffPanel';
import { Tabs, type TabSpec } from './Tabs';

/** Props for {@link ReviewScreen}. */
export interface ReviewScreenProps {
  readonly result: ReviewResult;
  readonly onEdit: (id: string, edit: ItemEdit) => boolean;
  readonly onRemove: (id: string) => void;
  readonly onToggleOption?: (itemId: string, option: string) => void;
  readonly onExcludeOption?: (option: string) => void;
  readonly replyBusy?: boolean;
  readonly checkingAi?: boolean;
  readonly canUndoReply?: boolean;
  readonly onApplyReply?: (text: string) => void;
  readonly onResolveConflict?: (conflictId: string, choice: 'original' | 'reply') => void;
  readonly onUndoReply?: () => void;
  readonly lastChange: string | null;
  readonly onUndo: () => void;
  readonly onReset: () => void;
  readonly onClear: () => void;
}

const RULES_NOTICE =
  'AI is unavailable right now, so keyword rules made this review. Every item still quotes the client’s exact words.';

function Notices({ result }: { readonly result: ReviewResult }): ReactElement {
  const notices = [...(result.mode === 'rules' ? [RULES_NOTICE] : []), ...reviewWarnings(result)];
  return (
    <>
      {notices.map((n) => (
        <p key={n} className="notice" role="status">
          {n}
        </p>
      ))}
    </>
  );
}

function modeTag(checkingAi: boolean | undefined, mode: ReviewResult['mode']): string {
  if (checkingAi) return 'Checking with AI…';
  return mode === 'ai' ? 'AI-checked' : 'Rules only (AI unavailable)';
}

function SummaryBar({
  result,
  checkingAi,
  onReset,
  onClear,
}: Pick<ReviewScreenProps, 'result' | 'checkingAi' | 'onReset' | 'onClear'>): ReactElement {
  const { settled, total } = settledCount(result);
  const checklist =
    result.projectType === 'web' ? '10-decision web/app checklist' : '7-decision general checklist';
  const modeLabel = modeTag(checkingAi, result.mode);
  return (
    <>
      <div className="summary row">
        <p>
          <strong>
            {settled} of {total}
          </strong>{' '}
          decisions settled ({checklist}) <span className="tag">{modeLabel}</span>
        </p>
        <div className="row">
          <button type="button" className="secondary" onClick={onReset}>
            New request
          </button>
          <button
            type="button"
            className="link"
            onClick={onClear}
            title="This review is saved only in this browser"
          >
            Clear saved draft
          </button>
        </div>
      </div>
      <SettledMeter result={result} />
      <Notices result={result} />
    </>
  );
}

function buildTabs(props: ReviewScreenProps, onShow: (span: Span) => void): TabSpec[] {
  const { result, onEdit, onRemove, onToggleOption, onExcludeOption } = props;
  const brief = buildBrief(result);
  const questions = buildQuestions(result.items, result.conflicts, result.selectedOptions);
  return [
    {
      name: `Review (${String(result.items.length)})`,
      panel: (
        <ReviewList
          items={result.items}
          onShow={onShow}
          onEdit={onEdit}
          onRemove={onRemove}
          selectedOptions={result.selectedOptions ?? {}}
          excludedOptions={result.excludedOptions ?? []}
          {...(onToggleOption ? { onToggleOption } : {})}
          {...(onExcludeOption ? { onExcludeOption } : {})}
        />
      ),
    },
    { name: 'Draft brief', panel: <BriefPanel brief={brief} questions={questions} /> },
    {
      name: `Questions (${String(questions.length)})`,
      panel: (
        <QuestionsPanel
          key={questions.map((q) => q.text).join('|')}
          questions={questions}
          projectTitle={brief.deliverables[0] ?? 'Project brief'}
          {...(result.selectedOptions ? { selectedOptions: result.selectedOptions } : {})}
        />
      ),
    },
    {
      name: 'Sign-off summary',
      panel: <SignOffPanel result={result} onShow={onShow} />,
    },
  ];
}

/** Live message for the last change, with an Undo button. */
function UndoBar({
  label,
  onUndo,
}: {
  readonly label: string | null;
  readonly onUndo: () => void;
}): ReactElement {
  return (
    <p className="undo" aria-live="polite">
      {label ? (
        <>
          {label}.{' '}
          <button type="button" className="link" onClick={onUndo}>
            Undo
          </button>
        </>
      ) : null}
    </p>
  );
}

function IgnoredLines({ result }: { readonly result: ReviewResult }): ReactElement | null {
  const lines = result.ignoredLines;
  if (!lines || lines.length === 0) return null;
  return (
    <details className="card ignored-lines">
      <summary>Not read as the client’s words ({lines.length})</summary>
      <ul>
        {lines.map((line) => (
          <li key={`${line.sender}-${String(line.span.start)}`}>
            <strong>{line.sender}:</strong> {line.text}
          </li>
        ))}
      </ul>
    </details>
  );
}

function LeftColumn({
  props,
  highlight,
  onShow,
}: {
  readonly props: ReviewScreenProps;
  readonly highlight: Span | null;
  readonly onShow: (span: Span) => void;
}): ReactElement {
  const { result } = props;
  return (
    <div>
      <OriginalRequest request={result.request} items={result.items} highlight={highlight} />
      {props.onApplyReply && props.onUndoReply ? (
        <ReplyBox
          version={result.version ?? 1}
          replies={result.replies ?? []}
          busy={props.replyBusy ?? false}
          canUndoReply={props.canUndoReply ?? false}
          onApplyReply={props.onApplyReply}
          onUndoReply={props.onUndoReply}
        />
      ) : null}
      <IgnoredLines result={result} />
      <AssumptionsLog
        caught={result.caught}
        audit={auditSummary(result)}
        onShow={onShow}
        request={result.request}
      />
    </div>
  );
}

/**
 * Renders the full review of one request.
 * @param props See {@link ReviewScreenProps}.
 * @returns The review layout.
 */
export function ReviewScreen(props: ReviewScreenProps): ReactElement {
  const [highlight, setHighlight] = useState<Span | null>(null);
  const { result } = props;
  return (
    <>
      <SummaryBar
        result={result}
        checkingAi={props.checkingAi ?? false}
        onReset={props.onReset}
        onClear={props.onClear}
      />
      <ConflictsBox
        conflicts={result.conflicts ?? []}
        onShow={setHighlight}
        {...(props.onResolveConflict ? { onResolve: props.onResolveConflict } : {})}
      />
      <UndoBar label={props.lastChange} onUndo={props.onUndo} />
      <div className="layout">
        <LeftColumn props={props} highlight={highlight} onShow={setHighlight} />
        <Tabs tabs={buildTabs(props, setHighlight)} />
      </div>
    </>
  );
}
