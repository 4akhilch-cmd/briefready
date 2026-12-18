/**
 * @module components/OptionChips
 * Improvement 1 UI: shows why an Unclear item is ambiguous ("Builder could read /
 * Client could read"), concrete option chips that drop into client questions,
 * and one-click "Not included" for higher-scope options.
 */
import type { ReactElement } from 'react';
import { optionsForItem } from '../core/options';
import type { ReviewItem } from '../core/types';

/** Props for {@link OptionChips}. */
export interface OptionChipsProps {
  readonly item: ReviewItem;
  readonly selected: readonly string[];
  readonly excluded: readonly string[];
  readonly onToggle: (itemId: string, option: string) => void;
  readonly onExclude: (option: string) => void;
}

interface ChipItemProps {
  readonly choice: string;
  readonly isPicked: boolean;
  readonly isExcluded: boolean;
  readonly onPick: () => void;
  readonly onExclude: () => void;
}

function ChipItem({
  choice,
  isPicked,
  isExcluded,
  onPick,
  onExclude,
}: ChipItemProps): ReactElement {
  return (
    <span className="chip-wrap">
      <button
        type="button"
        className={`chip${isPicked ? ' chip-on' : ''}`}
        aria-pressed={isPicked}
        onClick={onPick}
      >
        {isPicked ? '✓ ' : '+ '}
        {choice}
      </button>
      {!isPicked && !isExcluded ? (
        <button
          type="button"
          className="link chip-exclude"
          aria-label={`Mark "${choice}" as Not included`}
          onClick={onExclude}
        >
          Not included
        </button>
      ) : null}
    </span>
  );
}

/** Renders the ambiguity note and selectable option chips for an Unclear item. */
export function OptionChips({
  item,
  selected,
  excluded,
  onToggle,
  onExclude,
}: OptionChipsProps): ReactElement | null {
  const spec = optionsForItem(item);
  if (!spec) return null;
  return (
    <div className="option-card">
      <p className="option-split">
        <strong>Builder could read:</strong> {spec.builderRead} ·{' '}
        <strong>Client could read:</strong> {spec.clientRead}
      </p>
      <div className="option-chips" role="group" aria-label={`Options for ${item.value}`}>
        {spec.choices.map((choice) => (
          <ChipItem
            key={choice}
            choice={choice}
            isPicked={selected.includes(choice)}
            isExcluded={excluded.includes(choice)}
            onPick={() => {
              onToggle(item.id, choice);
            }}
            onExclude={() => {
              onExclude(choice);
            }}
          />
        ))}
      </div>
    </div>
  );
}
