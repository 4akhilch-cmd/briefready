/**
 * @module components/ReviewList
 * Items grouped as Confirmed, Not wanted, Unclear and Missing.
 */
import type { ReactElement } from 'react';
import type { ItemEdit } from '../core/edit';
import type { ReviewItem, Span } from '../core/types';
import { ItemCard } from './ItemCard';
import { LABEL_ORDER, LABEL_TEXT } from './labels';

/** Props for {@link ReviewList}. */
export interface ReviewListProps {
  readonly items: readonly ReviewItem[];
  readonly onShow: (span: Span) => void;
  readonly onEdit: (id: string, edit: ItemEdit) => boolean;
  readonly onRemove: (id: string) => void;
  readonly selectedOptions?: Readonly<Record<string, readonly string[]>>;
  readonly excludedOptions?: readonly string[];
  readonly onToggleOption?: (itemId: string, option: string) => void;
  readonly onExcludeOption?: (option: string) => void;
}

/**
 * Renders the non-empty label groups.
 * @param props See {@link ReviewListProps}.
 * @returns The grouped lists.
 */
export function ReviewList({
  items,
  selectedOptions,
  excludedOptions,
  ...actions
}: ReviewListProps): ReactElement {
  return (
    <>
      {LABEL_ORDER.map((label) => {
        const group = items.filter((i) => i.label === label);
        if (group.length === 0) return null;
        return (
          <section
            key={label}
            aria-labelledby={`group-${label}`}
            className={`group group-${label}`}
          >
            <h3 id={`group-${label}`}>
              {LABEL_TEXT[label]} ({group.length})
            </h3>
            <ul>
              {group.map((item) => (
                <ItemCard
                  key={item.id}
                  item={item}
                  selectedOptions={selectedOptions?.[item.id] ?? []}
                  excludedOptions={excludedOptions ?? []}
                  {...actions}
                />
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
