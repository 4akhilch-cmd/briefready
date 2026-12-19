/**
 * @module components/SavedBriefsList
 * Displays up to 10 browser-saved briefs on the start screen with one-click
 * Open and Delete actions. Nothing leaves the browser.
 */
import type { ReactElement } from 'react';
import type { SavedBriefEntry } from '../lib/draft-store';

/** Props for {@link SavedBriefsList}. */
export interface SavedBriefsListProps {
  readonly briefs: readonly SavedBriefEntry[];
  readonly onOpen: (id: string) => void;
  readonly onDelete: (id: string) => void;
}

/** Renders the saved-briefs list when at least one brief is saved. */
export function SavedBriefsList({
  briefs,
  onOpen,
  onDelete,
}: SavedBriefsListProps): ReactElement | null {
  if (briefs.length === 0) return null;
  return (
    <section className="card saved-briefs" aria-label="Saved briefs">
      <h3>Saved briefs ({briefs.length})</h3>
      <ul className="saved-list">
        {briefs.map((entry) => (
          <li key={entry.id} className="row saved-row">
            <button
              type="button"
              className="link"
              onClick={() => {
                onOpen(entry.id);
              }}
            >
              {entry.name}
            </button>
            <button
              type="button"
              className="link chip-exclude"
              aria-label={`Delete saved brief ${entry.name}`}
              onClick={() => {
                onDelete(entry.id);
              }}
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
