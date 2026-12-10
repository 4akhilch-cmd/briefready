/**
 * @module components/HowItWorks
 * Start-screen explainer: a worked specimen of a marked-up request, the
 * label legend, and three steps, so a first-time user (or judge) knows what
 * to expect without help.
 */
import type { ReactElement } from 'react';
import type { Label } from '../core/types';
import { LABEL_TEXT } from './labels';

const STEPS: readonly (readonly [string, string])[] = [
  ['Paste', 'the client’s message, exactly as it arrived.'],
  ['Check', 'AI proposes items; code keeps only what the client’s own words prove.'],
  ['Send', 'an honest draft brief and the questions to ask, edited and copied.'],
];

/** Specimen rows: label, what the label means, and the example finding. */
const SPECIMEN: readonly (readonly [Label, string, string])[] = [
  ['confirmed', 'said word for word', 'Deliverable: bakery website'],
  ['unclear', 'vague or tentative', 'Deadline: “quickly” has no date'],
  ['excluded', 'client does not want it', 'Features: no online payments'],
  ['missing', 'never mentioned', 'Budget, pages, hosting, style…'],
];

function Specimen(): ReactElement {
  return (
    <figure className="specimen">
      <figcaption className="kicker">Specimen · what a review looks like</figcaption>
      <blockquote className="original">
        “Need a <span className="ann ann-confirmed">bakery website</span>{' '}
        <span className="ann ann-unclear">quickly</span>,{' '}
        <span className="ann ann-excluded">no online payments</span>.”
      </blockquote>
      <ul className="legend" aria-label="What the labels mean">
        {SPECIMEN.map(([label, meaning, example]) => (
          <li key={label} className={`label-${label}`}>
            <span className="badge">{LABEL_TEXT[label]}</span>
            <span>
              {example}
              <span className="meaning">{meaning}</span>
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

/**
 * Renders the specimen and the steps.
 * @returns The explainer section.
 */
export function HowItWorks(): ReactElement {
  return (
    <section aria-labelledby="how-heading" className="how">
      <h2 id="how-heading">How it works</h2>
      <Specimen />
      <ol className="steps">
        {STEPS.map(([verb, rest]) => (
          <li key={verb}>
            <strong>{verb}</strong> {rest}
          </li>
        ))}
      </ol>
    </section>
  );
}
