/**
 * @module components/SampleButtons
 * "Try a sample" buttons that fill the request box.
 */
import type { ReactElement } from 'react';
import { SAMPLES } from '../samples';

/**
 * Renders one button per sample request.
 * @param props `onPick` receives the sample text.
 * @returns The button group.
 */
export function SampleButtons({
  onPick,
}: {
  readonly onPick: (text: string) => void;
}): ReactElement {
  return (
    <div className="samples" role="group" aria-label="Try a sample request">
      <span>Try a sample:</span>
      {SAMPLES.map((s) => (
        <button
          key={s.name}
          type="button"
          className="secondary"
          onClick={() => {
            onPick(s.text);
          }}
        >
          {s.name}
        </button>
      ))}
    </div>
  );
}
