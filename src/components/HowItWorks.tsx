/**
 * @module components/HowItWorks
 * Three-step explainer and label legend on the start screen, so a first-time
 * user (or judge) knows what to expect without help.
 */
import type { ReactElement } from 'react';
import type { Label } from '../core/types';
import { LABEL_ORDER, LABEL_TEXT } from './labels';

const STEPS: readonly (readonly [string, string])[] = [
  ['Paste', 'the client’s message, exactly as it arrived.'],
  ['Check', 'AI proposes items; code keeps only what the client’s own words prove.'],
  ['Send', 'an honest draft brief and the questions to ask, edited and copied.'],
];

const MEANING: Readonly<Record<Label, string>> = {
  confirmed: 'the client said it, word for word',
  excluded: 'the client said they do not want it',
  unclear: 'vague or tentative wording',
  missing: 'never mentioned: to be confirmed',
};

/**
 * Renders the steps and the legend.
 * @returns The explainer section.
 */
export function HowItWorks(): ReactElement {
  return (
    <section aria-labelledby="how-heading" className="how">
      <h2 id="how-heading">How it works</h2>
      <ol className="steps">
        {STEPS.map(([verb, rest]) => (
          <li key={verb}>
            <strong>{verb}</strong> {rest}
          </li>
        ))}
      </ol>
      <ul className="legend" aria-label="What the labels mean">
        {LABEL_ORDER.map((l) => (
          <li key={l} className={`label-${l}`}>
            <span className="badge">{LABEL_TEXT[l]}</span> {MEANING[l]}
          </li>
        ))}
      </ul>
    </section>
  );
}
