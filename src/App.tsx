/**
 * @module App
 * Root component: start screen until a review exists, then the review
 * screen. Composition only; state lives in `useReview`.
 */
import type { ReactElement } from 'react';
import { HowItWorks } from './components/HowItWorks';
import { RequestForm } from './components/RequestForm';
import { ReviewScreen } from './components/ReviewScreen';
import { APP } from './config';
import { useReview, type UseReviewOptions } from './hooks/useReview';

/** Props for {@link App}; fetch and storage are injected only in tests. */
export type AppProps = UseReviewOptions;

function StartScreen({ review }: { readonly review: ReturnType<typeof useReview> }): ReactElement {
  return (
    <div className="start">
      <div>
        {review.hasSaved ? (
          <p className="resume row">
            <button type="button" className="secondary" onClick={review.resume}>
              Resume your last review
            </button>
            <span className="hint">Saved only in this browser.</span>
          </p>
        ) : null}
        <RequestForm
          busy={review.state.status === 'loading'}
          onSubmit={(text) => {
            void review.submit(text);
          }}
        />
      </div>
      <HowItWorks />
    </div>
  );
}

/**
 * Renders the whole app.
 * @param props See {@link AppProps}.
 * @returns The app tree.
 */
export function App(props: AppProps = {}): ReactElement {
  const review = useReview(props);
  const { state } = review;
  return (
    <>
      <header className="masthead">
        <div>
          <p className="kicker">Client request → honest brief</p>
          <h1>{APP.name}</h1>
          <p className="tagline">
            {APP.tagline}. Nothing appears as a fact unless the client’s own words prove it.
          </p>
        </div>
        <ul className="masthead-facts" aria-label="About this tool">
          <li>No login</li>
          <li>Every fact quoted</li>
          <li>AI checked by code</li>
        </ul>
      </header>
      {state.status === 'ready' ? (
        <ReviewScreen
          result={state.result}
          onEdit={review.edit}
          onRemove={review.remove}
          onToggleOption={review.toggleOption}
          onExcludeOption={review.excludeOption}
          lastChange={review.lastChange}
          onUndo={review.undo}
          onReset={review.reset}
          onClear={review.clearSaved}
        />
      ) : (
        <StartScreen review={review} />
      )}
    </>
  );
}
