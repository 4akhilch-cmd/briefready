/**
 * @module components/ReviewScreen
 * The result screen: original request and caught assumptions on the left,
 * Review / Brief / Questions tabs on the right.
 */
import { useState, type ReactElement } from 'react';
import { buildBrief } from '../core/brief';
import type { ItemEdit } from '../core/edit';
import { buildQuestions } from '../core/questions';
import { settledCount } from '../core/review';
import type { ReviewResult, Span } from '../core/types';
import { AssumptionsLog } from './AssumptionsLog';
import { BriefPanel } from './BriefPanel';
import { OriginalRequest } from './OriginalRequest';
import { QuestionsPanel } from './QuestionsPanel';
import { ReviewList } from './ReviewList';
import { SettledMeter } from './SettledMeter';
import { Tabs, type TabSpec } from './Tabs';

/** Props for {@link ReviewScreen}. */
export interface ReviewScreenProps {
  readonly result: ReviewResult;
  readonly onEdit: (id: string, edit: ItemEdit) => boolean;
  readonly onRemove: (id: string) => void;
  readonly onReset: () => void;
}

function SummaryBar({
  result,
  onReset,
}: Pick<ReviewScreenProps, 'result' | 'onReset'>): ReactElement {
  const { settled, total } = settledCount(result);
  const checklist =
    result.projectType === 'web' ? '9-decision web/app checklist' : '6-decision general checklist';
  return (
    <>
      <div className="summary row">
        <p>
          <strong>
            {settled} of {total}
          </strong>{' '}
          decisions settled ({checklist})
        </p>
        <button type="button" className="secondary" onClick={onReset}>
          New request
        </button>
      </div>
      <SettledMeter result={result} />
      {result.mode === 'rules' ? (
        <p className="notice" role="status">
          AI is busy, so this review used keyword rules only. Every item still quotes the client’s
          exact words.
        </p>
      ) : null}
    </>
  );
}

function buildTabs(props: ReviewScreenProps, onShow: (span: Span) => void): TabSpec[] {
  const { result, onEdit, onRemove } = props;
  const questions = buildQuestions(result.items);
  return [
    {
      name: `Review (${String(result.items.length)})`,
      panel: (
        <ReviewList items={result.items} onShow={onShow} onEdit={onEdit} onRemove={onRemove} />
      ),
    },
    { name: 'Draft brief', panel: <BriefPanel brief={buildBrief(result)} /> },
    {
      name: `Questions (${String(questions.length)})`,
      panel: <QuestionsPanel key={questions.map((q) => q.text).join('|')} questions={questions} />,
    },
  ];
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
      <SummaryBar result={result} onReset={props.onReset} />
      <div className="layout">
        <div>
          <OriginalRequest request={result.request} highlight={highlight} />
          <AssumptionsLog caught={result.caught} onShow={setHighlight} />
        </div>
        <Tabs tabs={buildTabs(props, setHighlight)} />
      </div>
    </>
  );
}
