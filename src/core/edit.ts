/**
 * @module core/edit
 * User edits. Turning an open item into Confirmed requires a note, so a
 * guess can never pass as the client's words.
 */
import type { Label, ReviewItem } from './types';

/** Change requested by the user for one item. */
export interface ItemEdit {
  readonly value?: string;
  readonly label?: Label;
  readonly note?: string;
}

/** True when this edit upgrades an item to Confirmed without client words. */
export function needsNote(item: ReviewItem, edit: ItemEdit): boolean {
  return edit.label === 'confirmed' && item.label !== 'confirmed';
}

/** Applies an edit; returns null when a required note is missing. */
export function applyEdit(item: ReviewItem, edit: ItemEdit): ReviewItem | null {
  const note = edit.note?.trim() ?? '';
  if (needsNote(item, edit) && note.length === 0) return null;
  const value = edit.value?.trim();
  const next: ReviewItem = {
    ...item,
    ...(value ? { value } : {}),
    ...(edit.label ? { label: edit.label } : {}),
  };
  return note.length > 0 ? { ...next, userNote: note } : next;
}

/** Replaces one item by id; unknown ids leave the list unchanged. */
export function replaceItem(
  items: readonly ReviewItem[],
  id: string,
  edit: ItemEdit,
): ReviewItem[] | null {
  const target = items.find((i) => i.id === id);
  if (!target) return [...items];
  const updated = applyEdit(target, edit);
  return updated ? items.map((i) => (i.id === id ? updated : i)) : null;
}

/** Removes one item by id. */
export function removeItem(items: readonly ReviewItem[], id: string): ReviewItem[] {
  return items.filter((i) => i.id !== id);
}
