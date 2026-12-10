/**
 * @module App
 * Root component: request form until a review exists, then the review
 * screen. Composition only; state lives in `useReview`.
 */
import type { ReactElement } from 'react';
import { RequestForm } from './components/RequestForm';
import { ReviewScreen } from './components/ReviewScreen';
import { APP } from './config';
import { useReview } from './hooks/useReview';
import type { FetchLike } from './lib/api-client';

/** Props for {@link App}; `fetchFn` is injected only in tests. */
export interface AppProps {
  readonly fetchFn?: FetchLike;
}

/**
 * Renders the whole app.
 * @param props See {@link AppProps}.
 * @returns The app tree.
 */
export function App({ fetchFn }: AppProps = {}): ReactElement {
  const { state, submit, edit, remove, reset } = useReview(fetchFn);
  return (
    <>
      <header>
        <p className="kicker">Client request → honest brief</p>
        <h1>{APP.name}</h1>
        <p className="tagline">
          {APP.tagline}. Nothing appears as a fact unless the client’s own words prove it.
        </p>
      </header>
      {state.status === 'ready' ? (
        <ReviewScreen result={state.result} onEdit={edit} onRemove={remove} onReset={reset} />
      ) : (
        <RequestForm
          busy={state.status === 'loading'}
          onSubmit={(text) => {
            void submit(text);
          }}
        />
      )}
    </>
  );
}
